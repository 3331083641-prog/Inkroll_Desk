import json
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
        "loaded_textures": [],
        "render_diagnostics": None,
        "title_chapter_count": 0,
        "title_theme_previews": [],
        "compendium_checks": {},
        "chapter_hud_checks": [],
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
            wait_frames(page, 35)
            time.sleep(0.5)
            wait_frames(page, 12)

            report["render_diagnostics"] = page.evaluate(
                "() => window.__INKROLL_ENGINE__?.getRenderDiagnostics?.() ?? null"
            )
            snap0 = page.evaluate("() => window.__INKROLL_ENGINE__?.getDebugSnapshot?.() ?? null")
            if snap0 and "fps" in snap0:
                report["fps_samples"].append(("title", snap0["fps"]))

            # 1. Verify Title Screen 8-chapter selector + live environment preview switching
            plaques = page.locator(".chapter-plaque")
            report["title_chapter_count"] = plaques.count()
            snap_view(page, "v6_01_title_8chapters.png", report)

            # Click through chapter plaques to verify live environment preview switching (Ch1 -> Ch4 -> Ch8 -> Ch1)
            for idx in [3, 7, 0]:
                plaques.nth(idx).click()
                wait_frames(page, 15)
                env_txt = page.locator(".chapter-preview-env").inner_text()
                report["title_theme_previews"].append({"idx": idx, "env": env_txt})
                if idx == 7:
                    snap_view(page, "v6_01b_title_celestial_preview.png", report)

            # 2. Verify 120-Obstacle Compendium modal ("百廿机枢图鉴 (120)")
            page.locator(".title-guide-btn").click()
            page.wait_for_selector(".compendium-modal", timeout=10000)
            wait_frames(page, 10)
            all_cards = page.locator(".obs-card").count()
            snap_view(page, "v6_02_compendium_120.png", report)

            # Test Puzzle-only filter
            page.locator("button:has-text('仅看益智机关')").click()
            wait_frames(page, 6)
            puzzle_cards = page.locator(".obs-card").count()
            page.locator("button:has-text('全部障碍')").click()
            wait_frames(page, 6)

            # Test Chapter 8 filter
            page.locator(".compendium-chapter-pills button:has-text('第八回')").click()
            wait_frames(page, 6)
            ch8_cards = page.locator(".obs-card").count()

            # Test search box ("传送" or "星")
            page.locator(".compendium-chapter-pills button:has-text('全部')").click()
            wait_frames(page, 4)
            search_inp = page.locator(".compendium-modal input[type='search'], .compendium-modal input[type='text']").first
            search_inp.fill("传送")
            wait_frames(page, 6)
            search_cards = page.locator(".obs-card").count()
            search_inp.fill("")
            wait_frames(page, 4)

            report["compendium_checks"] = {
                "all_cards": all_cards,
                "puzzle_cards": puzzle_cards,
                "ch8_cards": ch8_cards,
                "search_portal_cards": search_cards,
            }
            page.keyboard.press("Escape")
            wait_frames(page, 10)

            # 3. Visit & capture ALL 8 differentiated chapters/environments + verify HUD stage tracker
            chapter_shots = [
                # (idx, filename, showcase_pos, yaw, dist, pitch)
                (0, "v6_03_ch1_morning_study.png", None, 0.0, 8.6, 0.54),
                (1, "v6_04_ch2_incense_pavilion.png", [-6.0, 4.45, -76.5], -1.25, 11.5, 0.50),
                (2, "v6_05_ch3_midnight_lantern.png", [18.6, 1.00, -102.0], 0.12, 10.6, 0.48),
                (3, "v6_06_ch4_celadon_water_court.png", [0.0, 0.80, -49.0], 0.18, 10.8, 0.50),
                (4, "v6_07_ch5_autumn_bamboo_canyon.png", [0.0, 1.40, -64.5], 0.16, 11.2, 0.50),
                (5, "v6_08_ch6_snow_plum_loft.png", [0.0, 1.40, -48.5], 0.18, 11.0, 0.50),
                (6, "v6_09_ch7_imperial_clockwork.png", [0.0, 1.40, -6.0], 0.14, 10.8, 0.50),
                (7, "v6_10_ch8_celestial_observatory.png", [15.64, 7.60, -73.0], 0.22, 11.5, 0.48),
            ]
            for idx, fname, pos, yaw, dist, pitch in chapter_shots:
                page.evaluate("(i) => window.__INKROLL_ENGINE__.startBuiltinLevel(i)", idx)
                page.wait_for_selector(".hud-layer", timeout=15000)
                wait_frames(page, 28)
                time.sleep(0.35)
                snap_view(page, fname, report, pos=pos, yaw=yaw, distance=dist, pitch=pitch)
                dbg = page.evaluate("() => window.__INKROLL_ENGINE__.getDebugSnapshot()")
                hud_stage = page.locator(".hud-stage-badge, .hud-stage-pill, .hud-stage-chip").first
                hud_stage_text = hud_stage.inner_text() if hud_stage.count() > 0 else ""
                report["fps_samples"].append((f"ch{idx+1}", dbg.get("fps")))
                report["chapter_hud_checks"].append({
                    "chapter": idx + 1,
                    "levelId": dbg.get("levelId"),
                    "fps": dbg.get("fps"),
                    "hudStageText": hud_stage_text.replace("\n", " "),
                })

            # Bonus showcase: Ch4 Celadon Ice + Sequence Lock & Ch7 Clockwork 5-Element Sequence Vault
            page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(6)")
            wait_frames(page, 24)
            snap_view(page, "v6_09b_ch7_clockwork_vault.png", report, pos=[2.6, 5.20, -61.0], yaw=0.20, distance=11.0, pitch=0.52)

            # 4. Run full 6/6 60Hz Rapier Physics Regression Suite (Tests 1-6 + zero collider leaks!)
            print("[TEST] Running runPhysicsRegressionSuite('all') (Tests 1-6)...")
            reg_report = page.evaluate(
                "async () => await window.__INKROLL_ENGINE__.runPhysicsRegressionSuite('all')"
            )
            report["regression_report"] = reg_report
            print(reg_report)
            lines = [ln for ln in (reg_report or "").splitlines() if ln.strip().startswith("[Test ")]
            report["regression_pass_all"] = (
                len(lines) >= 6 and all(" PASS " in ln for ln in lines) and "FAIL" not in (reg_report or "")
            )

            # Capture Physics Debug Panel with 6/6 PASS report scrolled to Test 4-6
            page.keyboard.press("F2")
            wait_frames(page, 18)
            page.evaluate(
                "() => { const el = document.getElementById('phys-regression-report'); if (el) el.scrollTop = el.scrollHeight; }"
            )
            wait_frames(page, 6)
            snap_view(page, "v6_11_physics_6of6_pass.png", report)
            page.keyboard.press("F2")
            wait_frames(page, 8)

            # 5. Verify AI Workshop v6 generation (new v6 preset)
            page.locator(".hud-menu-trigger").click()
            wait_frames(page, 6)
            page.locator("button:has-text('AI 一句话造案')").click()
            page.wait_for_selector("textarea", timeout=10000)
            page.fill("textarea", "九霄观星失重星河，双传送门配五行顺序机关、八卦转盘与青铜弹鼓")
            wait_frames(page, 6)
            page.locator("button:has-text('展宣造案')").click()
            wait_frames(page, 32)
            time.sleep(0.4)
            snap_view(page, "v6_12_ai_workshop_v6.png", report)

            # 6. Mobile Portrait (390x844) — Title 8-Chapter Selector + Gameplay HUD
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
            mob_page.screenshot(path=str(SHOT_DIR / "v6_13_mobile_title_8ch.png"))
            report["screenshots"].append("v6_13_mobile_title_8ch.png")
            print("[SHOT] v6_13_mobile_title_8ch.png")

            mob_page.evaluate("() => window.__INKROLL_ENGINE__.startBuiltinLevel(7)")
            mob_page.wait_for_selector(".hud-layer", timeout=15000)
            wait_frames(mob_page, 25)
            mob_page.screenshot(path=str(SHOT_DIR / "v6_13b_mobile_gameplay_ch8.png"))
            report["screenshots"].append("v6_13b_mobile_gameplay_ch8.png")
            print("[SHOT] v6_13b_mobile_gameplay_ch8.png")

            mob_ctx.close()
            context.close()
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    out_json = ROOT / "scripts" / "v6_browser_report.json"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n=== SUMMARY ===")
    print("RenderDiagnostics:", json.dumps(report["render_diagnostics"], ensure_ascii=False))
    print("Title chapters:", report["title_chapter_count"], "Previews:", report["title_theme_previews"])
    print("Compendium:", report["compendium_checks"])
    print("Chapter HUD checks:", report["chapter_hud_checks"])
    print("FPS samples:", report["fps_samples"])
    print("Console errors:", len(report["console_errors"]), report["console_errors"][:5])
    print("Page errors:", len(report["page_errors"]), report["page_errors"][:5])
    print("Failed requests:", len(report["failed_requests"]), report["failed_requests"][:5])
    print("Loaded GLBs:", len(report["loaded_glbs"]))
    print("Regression 6/6 PASS:", report["regression_pass_all"])
    if (
        report["console_errors"]
        or report["page_errors"]
        or report["failed_requests"]
        or not report["regression_pass_all"]
        or report["title_chapter_count"] != 8
        or report["compendium_checks"].get("all_cards") != 120
    ):
        sys.exit(1)


if __name__ == "__main__":
    main()
