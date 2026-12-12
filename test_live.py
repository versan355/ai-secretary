# -*- coding: utf-8 -*-
"""Проверка живого сайта: регистрация, вход, главная страница."""
from playwright.sync_api import sync_playwright

BASE = "https://sekretar.aisalnikov.ru"

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1600, "height": 900})

    pg.goto(BASE + "/login", wait_until="load")
    pg.wait_for_timeout(800)
    pg.screenshot(path=r"D:\Web_new_GLM\ai-secretary\shots\live-1-login.png")

    pg.goto(BASE + "/register")
    pg.fill('input[type="email"]', "test@secretar.local")
    pg.fill('input[placeholder*="Пароль"]', "testparol123")
    pg.fill('input[placeholder*="Повторите"]', "testparol123")
    pg.click('button:has-text("Создать аккаунт")')
    pg.wait_for_url("**/meetings", timeout=20000)
    pg.wait_for_timeout(1200)
    pg.screenshot(path=r"D:\Web_new_GLM\ai-secretary\shots\live-2-meetings.png")
    assert "Новая встреча" in pg.content()
    print("LIVE OK: регистрация и вход работают, HTTPS в порядке")
    b.close()
