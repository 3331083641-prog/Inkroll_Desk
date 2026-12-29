import json
import os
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


def wait_frames(page, n: int = 8) -> None:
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


def set_shot_view(page, pos, yaw=0.0, distance=8.4, pitch=0.56):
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
    time.sleep(0.45)
    wait_frames(page, 24)


def main():
    # Launch vite preview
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
        "loaded_textures": [],
        "render_diagnostics": None,
        "title_snapshot": None,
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
                elif "/textures/" in u:
                    name = u.rsplit("/", 1)[-1]
                    if name not in report["loaded_textures"]:
                        report["loaded_textures"].append(name)

            page.on("console", on_console)
            page.on("pageerror", on_pageerror)
            page.on("response", on_response)

            page.goto(URL, wait_until="networkidle", timeout=60000)
            page.wait_for_selector(".title-stage", timeout=45000)
            wait_frames(page, 40)
            time.sleep(0.6)
            wait_frames(page, 15)

            # Capture RenderPipeline diagnostics & FPS
            report["render_diagnostics"] = page.evaluate(
                "() => window.__INKROLL_ENGINE__?.getRenderDiagnostics?.() ?? null"
            )
            report["title_snapshot"] = page.evaluate(
                "() => window.__INKROLL_ENGINE__?.getDebugSnapshot?.() ?? null"
            )
            if report["title_snapshot"] and "fps" in report["title_snapshot"]:
                report["fps_samples"].append(("title", report["title_snapshot"]["fps"]))

            def snap(filename: str):
                out = SHOT_DIR / filename
                page.screenshot(path=str(out))
                report["screenshots"].append(filename)
                print(f"[SHOT] {filename}")

            # 1. Title screen
            snap("v5_01_title_screen.png")

            # 2. Level 1 gameplay start + close-up hero/materials inspection
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(0)")
            page.wait_for_selector(".hud-layer", timeout=15000)
            wait_frames(page, 30)
            time.sleep(0.4)
            snap("v5_02_level1_gameplay.png")
            fps_l1 = page.evaluate("() => window.__INKROLL_ENGINE__.getDebugSnapshot().fps")
            report["fps_samples"].append(("level1", fps_l1))

            # Close-up hero + ink ball + inkstone + coins + Ming study hall material inspection
            set_shot_view(page, [0.0, 0.72, -1.25], yaw=0.68, distance=3.20, pitch=0.25)
            snap("v5_03_closeup_materials.png")

            # Level 1 v5 puzzle showcase: Pressure plate + Brush rack low gate
            set_shot_view(page, [0.0, 2.38, -69.6], yaw=0.18, distance=9.2, pitch=0.56)
            snap("v5_04_level1_plate_gate.png")

            # Level 1 v5 puzzle showcase: Push-block-into-socket courtyard + bridge
            set_shot_view(page, [18.5, 2.38, -90.0], yaw=-0.22, distance=11.0, pitch=0.60)
            snap("v5_04b_level1_block_bridge.png")

            # Level 1 v5 puzzle showcase: Bagua turntable + dragon wind valve
            set_shot_view(page, [18.5, 2.38, -122.2], yaw=0.38, distance=10.5, pitch=0.58)
            snap("v5_04c_level1_turntable.png")

            # 3. Level 2 Grand Study Hall + wind valve + multi-tier pagoda sky course
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(1)")
            wait_frames(page, 30)
            time.sleep(0.4)
            # Show wind valve + headwind bridge + pagoda + Ming desks + wood floor
            set_shot_view(page, [-1.5, 4.46, -74.6], yaw=-1.28, distance=12.5, pitch=0.52)
            snap("v5_05_level2_study_wind_valve.png")

            # Level 2 multi-tier sky overpass looking across the Grand Study Hall (clean on overpass arch!)
            set_shot_view(page, [-2.3, 9.05, -157.9], yaw=-1.35, distance=13.2, pitch=0.48)
            snap("v5_05b_level2_sky_overpass.png")
            fps_l2 = page.evaluate("() => window.__INKROLL_ENGINE__.getDebugSnapshot().fps")
            report["fps_samples"].append(("level2", fps_l2))

            # 4. Level 3 Magnetic bronze ruler + pendulums + dual bells + sky overpass
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(2)")
            wait_frames(page, 30)
            time.sleep(0.4)
            set_shot_view(page, [0.0, 0.92, -29.2], yaw=0.14, distance=9.6, pitch=0.54)
            snap("v5_06_level3_magnetic_pendulum.png")

            # Level 3 Dual-bell resonance drawbridge + sky finale
            set_shot_view(page, [18.5, 1.00, -104.2], yaw=0.06, distance=10.2, pitch=0.46)
            snap("v5_06b_level3_dual_bells.png")

            # Level 3 Sky Overpass & Finale Jade Seal
            set_shot_view(page, [0.0, 8.52, -214.0], yaw=0.10, distance=11.0, pitch=0.48)
            snap("v5_06c_level3_sky_finale.png")
            fps_l3 = page.evaluate("() => window.__INKROLL_ENGINE__.getDebugSnapshot().fps")
            report["fps_samples"].append(("level3", fps_l3))

            # 5. Automated 60Hz Rapier Physics Regression Suite (Tests 1-5 + 20-cycle zero leak!)
            print("[TEST] Running runPhysicsRegressionSuite('all') (Tests 1-5)...")
            reg_report = page.evaluate(
                "async () => await window.__INKROLL_ENGINE__.runPhysicsRegressionSuite('all')"
            )
            report["regression_report"] = reg_report
            print(reg_report)
            lines = [ln for ln in (reg_report or "").splitlines() if ln.strip().startswith("[Test ")]
            report["regression_pass_all"] = (
                len(lines) >= 5 and all(" PASS " in ln for ln in lines) and "FAIL" not in (reg_report or "")
            )

            # Open Physics Debug Panel via F2 so regression 5/5 report + wireframes show cleanly
            page.keyboard.press("F2")
            wait_frames(page, 18)
            page.evaluate("() => { const el = document.getElementById('phys-regression-report'); if (el) el.scrollTop = el.scrollHeight; }")
            wait_frames(page, 6)
            snap("v5_07_physics_5of5_pass.png")
            page.keyboard.press("F2")
            wait_frames(page, 8)

            # 6. Verify AI Workshop ("一句话造案") live generation with v5 mechanics
            if page.locator(".hud-menu-trigger").is_visible():
                page.locator(".hud-menu-trigger").click()
                wait_frames(page, 6)
                page.locator("button:has-text('AI 一句话造案')").click()
            else:
                page.locator("button:has-text('AI 一句话造案')").click()
            page.wait_for_selector("textarea", timeout=10000)
            page.fill("textarea", "月夜红灯笼宋代古桥，满桌青铜剑与八卦转盘、龙首风阀、玄铁推块")
            wait_frames(page, 6)
            page.locator("button:has-text('展宣造案')").click()
            wait_frames(page, 35)
            time.sleep(0.5)
            snap("v5_08_ai_workshop_v5.png")

            # 7. Mobile portrait layout (390x844) — Title + Gameplay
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
            wait_frames(mob_page, 30)
            mob_page.screenshot(path=str(SHOT_DIR / "v5_09_mobile_title.png"))
            report["screenshots"].append("v5_09_mobile_title.png")
            print("[SHOT] v5_09_mobile_title.png")

            mob_page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(0)")
            mob_page.wait_for_selector(".hud-layer", timeout=15000)
            wait_frames(mob_page, 25)
            mob_page.screenshot(path=str(SHOT_DIR / "v5_09b_mobile_gameplay.png"))
            report["screenshots"].append("v5_09b_mobile_gameplay.png")
            print("[SHOT] v5_09b_mobile_gameplay.png")

            mob_ctx.close()
            context.close()
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    out_json = ROOT / "scripts" / "v5_browser_report.json"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n=== SUMMARY ===")
    print("RenderDiagnostics:", json.dumps(report["render_diagnostics"], ensure_ascii=False))
    print("FPS samples:", report["fps_samples"])
    print("Console errors:", len(report["console_errors"]), report["console_errors"][:5])
    print("Page errors:", len(report["page_errors"]), report["page_errors"][:5])
    print("Failed requests:", len(report["failed_requests"]), report["failed_requests"][:5])
    print("Loaded GLBs:", len(report["loaded_glbs"]))
    print("Loaded textures:", len(report["loaded_textures"]))
    print("Regression 5/5 PASS:", report["regression_pass_all"])
    if (
        report["console_errors"]
        or report["page_errors"]
        or report["failed_requests"]
        or not report["regression_pass_all"]
    ):
        sys.exit(1)


if __name__ == "__main__":
    main()
