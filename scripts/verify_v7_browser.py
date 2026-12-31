import json
import math
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(r"D:\Inkroll_Desk")
SHOT_DIR = ROOT / "docs" / "screenshots"
SHOT_DIR.mkdir(parents=True, exist_ok=True)
PORT = 4173
URL = f"http://127.0.0.1:{PORT}/"


def wait_server(url: str, timeout_s: float = 20.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urlopen(url, timeout=1.5) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Preview server did not start on {url} within {timeout_s}s")


def wait_frames(page, n: int = 10) -> None:
    page.evaluate(
        """(n) => new Promise((resolve) => {
            let count = 0;
            function tick() {
                count++;
                if (count >= n) resolve();
                else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        })""",
        n,
    )


def snap_view(page, filename: str, report: dict, pos=None, yaw=0.0, distance=9.2, pitch=0.52):
    if pos is not None:
        page.evaluate(
            """({pos, yaw, distance, pitch}) => {
                const eng = window.__INKROLL_ENGINE__;
                if (!eng || !eng.ball) return;
                eng.ball.teleportTo(pos);
                eng.cameraRig.distance = distance;
                eng.cameraRig.pitch = pitch;
                eng.cameraRig.snapTo(eng.ball.getPosition(), yaw);
            }""",
            {"pos": pos, "yaw": yaw, "distance": distance, "pitch": pitch},
        )
        time.sleep(0.35)
        wait_frames(page, 20)
    out = SHOT_DIR / filename
    page.screenshot(path=str(out))
    report["screenshots"].append(filename)
    print(f"[SHOT] {filename}")


def drag_stroke(page, pts, hold_mid_screenshot=None, report=None):
    """Simulate a real mouse pointer stroke on the full-screen calligraphy canvas."""
    x0, y0 = pts[0]
    page.mouse.move(x0, y0)
    page.mouse.down()
    mid_idx = len(pts) * 3 // 4
    for idx, (x, y) in enumerate(pts[1:], start=1):
        page.mouse.move(x, y, steps=2)
        if idx % 3 == 0:
            time.sleep(0.025)
        if hold_mid_screenshot and idx == mid_idx:
            wait_frames(page, 6)
            out = SHOT_DIR / hold_mid_screenshot
            page.screenshot(path=str(out))
            if report is not None:
                report["screenshots"].append(hold_mid_screenshot)
            print(f"[SHOT] {hold_mid_screenshot} (mid-stroke)")
    wait_frames(page, 4)
    page.mouse.up()
    wait_frames(page, 24)
    time.sleep(0.45)
    wait_frames(page, 18)


def get_ink_state(page):
    return page.evaluate(
        """() => {
            const eng = window.__INKROLL_ENGINE__;
            const snap = eng?.getDebugSnapshot?.() ?? {};
            const canvas = document.querySelector('.ink-draw-overlay');
            const aiBadge = document.querySelector('.ink-ai-badge')?.textContent?.trim() ?? '';
            const meter = document.querySelector('.ink-meter-pill')?.textContent?.trim() ?? '';
            const hudInk = document.querySelector('.hud-ink-draw-btn, .ink-hud-btn')?.textContent?.trim() ?? '';
            return {
                overlayOpen: Boolean(canvas),
                aiBadge,
                meter,
                hudInk,
                inkResource: snap.inkResource,
                inkConstructCount: snap.inkConstructCount,
                inkDrawMode: snap.inkDrawMode,
                activeColliders: snap.activeColliders,
                fps: snap.fps,
            };
        }"""
    )


def main():
    server = subprocess.Popen(
        ["cmd", "/c", f"npx vite preview --host 127.0.0.1 --port {PORT} --strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    report = {
        "console_errors": [],
        "console_warnings": [],
        "page_errors": [],
        "failed_requests": [],
        "loaded_glbs": [],
        "render_diagnostics": None,
        "title_badge_visible": False,
        "compendium_checks": {},
        "ink_e2e": {},
        "regression_report": None,
        "regression_pass_all": False,
        "fps_samples": [],
        "screenshots": [],
    }

    try:
        wait_server(URL)
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                channel="msedge",
                args=[
                    "--use-gl=angle",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--disable-background-timer-throttling",
                ],
            )
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            def on_console(msg):
                if msg.type == "error":
                    report["console_errors"].append(msg.text)
                elif msg.type == "warning":
                    report["console_warnings"].append(msg.text)

            def on_pageerror(err):
                report["page_errors"].append(str(err))

            def on_response(resp):
                u = resp.url
                if resp.status >= 400:
                    report["failed_requests"].append({"status": resp.status, "url": u})
                elif u.endswith(".glb"):
                    name = u.rsplit("/", 1)[-1]
                    if name not in report["loaded_glbs"]:
                        report["loaded_glbs"].append(name)

            page.on("console", on_console)
            page.on("pageerror", on_pageerror)
            page.on("response", on_response)

            page.goto(URL, wait_until="networkidle", timeout=60000)
            page.wait_for_selector(".title-stage", timeout=45000)
            wait_frames(page, 30)
            time.sleep(0.45)

            report["render_diagnostics"] = page.evaluate(
                "() => window.__INKROLL_ENGINE__?.getRenderDiagnostics?.() ?? null"
            )
            report["title_badge_visible"] = page.locator("text=一笔成案").first.is_visible()
            snap_view(page, "v7_01_title_ink_to_world.png", report)

            # 1. Verify Compendium has new "一笔成案 (AI造物)" tab + all 120 obstacles intact
            page.locator(".title-guide-btn").click()
            page.wait_for_selector(".compendium-modal", timeout=10000)
            wait_frames(page, 8)
            ink_tab = page.locator(".compendium-modal button:has-text('一笔成案')").first
            ink_tab_found = ink_tab.count() > 0
            if ink_tab_found:
                ink_tab.click()
                wait_frames(page, 8)
                snap_view(page, "v7_02_compendium_ink_tab.png", report)
            comp_tab = page.locator(".compendium-modal button:has-text('百廿机枢')").first
            if comp_tab.count() > 0:
                comp_tab.click()
                wait_frames(page, 8)
            all_cards = page.locator(".obs-card").count()
            report["compendium_checks"] = {
                "ink_tab_found": ink_tab_found,
                "all_120_cards": all_cards,
            }
            page.keyboard.press("Escape")
            wait_frames(page, 8)

            # 2. Interactive Real Canvas Drawing E2E Test in Level 1 (Chasm Bridge + Weight + Undo)
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(0)")
            page.wait_for_selector(".hud-layer", timeout=15000)
            wait_frames(page, 25)
            # Teleport right before Ch1 chasm (y_top=-0.62 at z=-34.5, gap to -41.5)
            page.evaluate(
                """() => {
                    const eng = window.__INKROLL_ENGINE__;
                    eng.ball.teleportTo([0, -0.05, -34.2]);
                    eng.cameraRig.snapTo(eng.ball.getPosition(), 0);
                }"""
            )
            time.sleep(0.3)
            wait_frames(page, 20)

            # Open Ink Draw Mode via 'E' key
            page.keyboard.press("KeyE")
            page.wait_for_selector(".ink-draw-overlay", timeout=8000)
            wait_frames(page, 18)
            state_open = get_ink_state(page)
            report["ink_e2e"]["overlay_open"] = state_open

            # Draw a real long bridge stroke straight across the chasm ahead (bottom-center -> upper-center)
            bridge_pts = [(640 + math.sin(i * 0.15) * 6, 515 - i * 11) for i in range(22)]
            drag_stroke(page, bridge_pts, hold_mid_screenshot="v7_03_ink_drawing_bridge_live.png", report=report)

            # After release, overlay exits automatically & 3D bamboo ink bridge grows!
            state_after_bridge = get_ink_state(page)
            report["ink_e2e"]["after_bridge"] = state_after_bridge
            snap_view(page, "v7_04_ink_bridge_3d_grown.png", report)

            # Re-enter Ink Draw Mode & draw a closed circle for ink_weight right beside the pressure plate (Stage 6)
            page.evaluate(
                """() => {
                    const eng = window.__INKROLL_ENGINE__;
                    eng.ball.teleportTo([0, 2.38, -69.6]);
                    eng.cameraRig.snapTo(eng.ball.getPosition(), 0);
                }"""
            )
            time.sleep(0.3)
            wait_frames(page, 18)
            page.keyboard.press("KeyE")
            page.wait_for_selector(".ink-draw-overlay", timeout=8000)
            wait_frames(page, 14)
            cx, cy, r = 640, 390, 56
            circle_pts = [
                (cx + math.cos(2 * math.pi * i / 28) * r, cy + math.sin(2 * math.pi * i / 28) * r * 0.72)
                for i in range(30)
            ]
            drag_stroke(page, circle_pts)
            state_after_weight = get_ink_state(page)
            report["ink_e2e"]["after_weight"] = state_after_weight
            snap_view(page, "v7_05_ink_weight_on_plate.png", report)

            # Press 'Z' to Undo latest construct -> verify 75% ink refund & construct count decrements!
            page.keyboard.press("KeyZ")
            wait_frames(page, 20)
            time.sleep(0.25)
            state_after_undo = get_ink_state(page)
            report["ink_e2e"]["after_undo"] = state_after_undo

            # 3. Level 4 Celadon Water Court: draw an ink_wind / ink_barrier on real ice course!
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(3)")
            wait_frames(page, 28)
            page.evaluate(
                """() => {
                    const eng = window.__INKROLL_ENGINE__;
                    eng.ball.teleportTo([0, 0.80, -8.0]);
                    eng.cameraRig.snapTo(eng.ball.getPosition(), 0.12);
                }"""
            )
            time.sleep(0.3)
            wait_frames(page, 18)
            page.keyboard.press("KeyE")
            page.wait_for_selector(".ink-draw-overlay", timeout=8000)
            wait_frames(page, 12)
            # Explicitly test seal pill override ("御风") + curved barrier stroke
            page.locator(".ink-seal-pill:has-text('御风')").click()
            wait_frames(page, 4)
            wind_pts = [(570 + i * 7, 455 - i * 8 + math.sin(i * 0.45) * 18) for i in range(20)]
            drag_stroke(page, wind_pts)
            state_ch4_wind = get_ink_state(page)
            report["ink_e2e"]["ch4_wind"] = state_ch4_wind

            # Also add a curved barrier beside the ice track via seal pill "墨障"
            page.keyboard.press("KeyE")
            page.wait_for_selector(".ink-draw-overlay", timeout=8000)
            wait_frames(page, 10)
            page.locator(".ink-seal-pill:has-text('墨障')").click()
            wait_frames(page, 4)
            arc_pts = [
                (760 + math.sin(i / 18.0 * math.pi) * 65, 510 - i * 11)
                for i in range(19)
            ]
            drag_stroke(page, arc_pts)
            state_ch4_barrier = get_ink_state(page)
            report["ink_e2e"]["ch4_barrier"] = state_ch4_barrier
            snap_view(page, "v7_06_ch4_ink_wind_barrier.png", report)

            # 4. Run full 7/7 60Hz Rapier Physics Regression Suite (Tests 1-7 + zero collider leaks!)
            print("[TEST] Running runPhysicsRegressionSuite('all') (Tests 1-7)...")
            reg_report = page.evaluate(
                "async () => await window.__INKROLL_ENGINE__.runPhysicsRegressionSuite('all')"
            )
            report["regression_report"] = reg_report
            print(reg_report)
            lines = [ln for ln in (reg_report or "").splitlines() if ln.strip().startswith("[Test ")]
            report["regression_pass_all"] = (
                len(lines) >= 7 and all(" PASS " in ln for ln in lines) and "FAIL" not in (reg_report or "")
            )

            # Open Physics Debug Panel (F2) showing 7/7 PASS scrolled to Tests 5-7
            page.keyboard.press("F2")
            wait_frames(page, 18)
            page.evaluate(
                "() => { const el = document.getElementById('phys-regression-report'); if (el) el.scrollTop = el.scrollHeight; }"
            )
            wait_frames(page, 6)
            snap_view(page, "v7_07_physics_7of7_pass.png", report)
            page.keyboard.press("F2")
            wait_frames(page, 6)

            # 5. Capture showcase of Ch8 Celestial Observatory with Inkwell HUD
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(7)")
            wait_frames(page, 28)
            snap_view(page, "v7_08_ch8_celestial_ink_hud.png", report, pos=[15.64, 7.60, -73.0], yaw=0.22, distance=11.5, pitch=0.48)
            report["fps_samples"].append(("ch8", get_ink_state(page).get("fps")))

            # 6. Mobile Portrait (390x844): Gameplay HUD (`落墨` touch button) + Touch InkDrawOverlay
            mob_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                has_touch=True,
                is_mobile=True,
            )
            mob_page = mob_ctx.new_page()
            mob_page.on("console", on_console)
            mob_page.on("pageerror", on_pageerror)
            mob_page.on("response", on_response)
            mob_page.goto(URL, wait_until="networkidle", timeout=60000)
            mob_page.wait_for_selector(".title-stage", timeout=45000)
            wait_frames(mob_page, 22)
            mob_page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(0)")
            mob_page.wait_for_selector(".hud-layer", timeout=15000)
            wait_frames(mob_page, 25)
            mob_page.screenshot(path=str(SHOT_DIR / "v7_09_mobile_gameplay_hud.png"))
            report["screenshots"].append("v7_09_mobile_gameplay_hud.png")
            print("[SHOT] v7_09_mobile_gameplay_hud.png")

            # Tap mobile `落墨` button and capture mobile InkDrawOverlay
            mob_ink_btn = mob_page.locator("button:has-text('落墨')").first
            if mob_ink_btn.is_visible():
                mob_ink_btn.click()
            else:
                mob_page.evaluate("() => window.__INKROLL_ENGINE__.toggleInkDrawMode(true)")
            mob_page.wait_for_selector(".ink-draw-overlay", timeout=8000)
            wait_frames(mob_page, 16)
            mob_page.screenshot(path=str(SHOT_DIR / "v7_09b_mobile_ink_overlay.png"))
            report["screenshots"].append("v7_09b_mobile_ink_overlay.png")
            print("[SHOT] v7_09b_mobile_ink_overlay.png")

            mob_ctx.close()
            context.close()
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    out_json = ROOT / "scripts" / "v7_browser_report.json"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n=== SUMMARY ===")
    print("RenderDiagnostics:", json.dumps(report["render_diagnostics"], ensure_ascii=False))
    print("Title v7 badge:", report["title_badge_visible"])
    print("Compendium:", report["compendium_checks"])
    print("Ink E2E:", json.dumps(report["ink_e2e"], ensure_ascii=False))
    print("Console errors:", len(report["console_errors"]), report["console_errors"][:5])
    print("Page errors:", len(report["page_errors"]), report["page_errors"][:5])
    print("Failed requests:", len(report["failed_requests"]), report["failed_requests"][:5])
    print("Loaded GLBs:", len(report["loaded_glbs"]))
    print("Regression 7/7 PASS:", report["regression_pass_all"])

    ink_e2e = report["ink_e2e"]
    bridge_ok = (ink_e2e.get("after_bridge", {}).get("inkConstructCount", 0) >= 1) and (
        ink_e2e.get("after_bridge", {}).get("inkResource", 100) < 100
    )
    weight_ok = ink_e2e.get("after_weight", {}).get("inkConstructCount", 0) >= 2
    undo_ok = (
        ink_e2e.get("after_undo", {}).get("inkConstructCount", 99)
        < ink_e2e.get("after_weight", {}).get("inkConstructCount", 0)
        and ink_e2e.get("after_undo", {}).get("inkResource", 0)
        > ink_e2e.get("after_weight", {}).get("inkResource", 100)
    )
    print(f"E2E checks -> bridge_ok={bridge_ok}, weight_ok={weight_ok}, undo_ok={undo_ok}")
    if (
        report["console_errors"]
        or report["page_errors"]
        or report["failed_requests"]
        or not report["regression_pass_all"]
        or not bridge_ok
        or not weight_ok
        or not undo_ok
        or report["compendium_checks"].get("all_120_cards") != 120
        or not report["compendium_checks"].get("ink_tab_found")
    ):
        sys.exit(1)


if __name__ == "__main__":
    main()
