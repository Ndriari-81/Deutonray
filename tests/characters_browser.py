"""Local end-to-end UI test with an in-memory Supabase mock; never writes production data.
Run from repository root with Python Playwright and Chromium installed."""
from pathlib import Path
import os
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1366,"height":900})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("https://cdn.jsdelivr.net/**",lambda r:r.fulfill(status=200,content_type="application/javascript",body=(ROOT/"tests/characters_mock.js").read_text()))
    page.goto(f"http://127.0.0.1:{server.server_port}/characters.html")
    page.locator("#workspace").wait_for(state="visible")
    def field(name):return page.locator(f'#fields [name="{name}"]')
    def save():
        page.locator("#save").click()
        page.locator("#editor").wait_for(state="hidden",timeout=5000)
    def tab(name):page.locator(f'[data-tab="{name}"]').click()
    def create(name,species):
        page.locator("#addCharacter").click()
        field("name").fill(name);field("species").fill(species);save()
        page.locator(".hero h2").filter(has_text=name).wait_for()
    create("Тест А","Повелитель времени")
    create("Тест Б","Человек")
    page.locator(".character").filter(has_text="Тест А").click()
    tab("identities");page.locator('[data-new="identities"]').click()
    field("name").fill("Тестовая идентичность")
    page.locator('[name="contexts"][value="official"]').check()
    field("official_birth_date").fill("3810.01.01")
    save()
    tab("states");page.locator('[data-new="states"]').click()
    field("name").fill("Прибытие")
    field("state_date").fill("3837.01.01")
    field("actualYears").fill("1000")
    field("profile").fill("Рост: 190 см\nПамять: сохранена")
    save()
    tab("overview")
    page.locator("#asOf").fill("3838.01.01")
    page.locator("#viewDate button").click()
    assert "1001 г." in page.locator("#detail").inner_text()
    assert "28 г." in page.locator("#detail").inner_text()
    assert "190 см" in page.locator("#detail").inner_text()
    tab("timeline");page.locator('[data-new="timeline"]').click()
    field("title").fill("Встреча");field("start_date").fill("3837.15.36")
    page.locator('[name="participant"]').nth(1).check()
    save()
    assert "Тест А, Тест Б" in page.locator("#detail").inner_text()
    page.locator('[data-new="timeline"]').click()
    field("title").fill("На следующий день")
    field("relative_to").select_option(label="Встреча");field("offset_days").fill("1")
    save()
    assert "3838.01.01" in page.locator("#detail").inner_text()
    page.locator(".character").filter(has_text="Тест Б").click();tab("timeline")
    assert "Встреча" in page.locator("#detail").inner_text()
    page.locator("#search").fill("Тестовая идентичность")
    assert page.locator(".character").count()==1
    page.locator("#search").fill("")
    page.screenshot(path="/tmp/characters-desktop.png")
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path="/tmp/characters-mobile.png")
    assert not errors,errors
    browser.close()
server.shutdown()
print("UI test passed: creation, identity, state, ages, shared/relative event, search, mobile width.")
