# -*- coding: utf-8 -*-
"""Браузерный тест AI-Секретаря: регистрация, проект, встреча, задачи, изоляция аккаунтов."""
import time
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3300"
SHOTS = r"D:\Web_new_GLM\ai-secretary\shots"
TS = str(int(time.time()))[-5:]
EMAIL1 = f"toliy{TS}@secretar.local"
EMAIL2 = f"veratest{TS}@secretar.local"
PW = "parol123"

def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1600, "height": 900})

    log("1. Открываю / — жду редирект на /login")
    pg.goto(BASE, wait_until="load")
    pg.wait_for_url("**/login", timeout=15000)
    log("   редирект на /login ок")

    log(f"2. Регистрация {EMAIL1}")
    pg.goto(BASE + "/register")
    pg.fill('input[type="email"]', EMAIL1)
    pg.fill('input[placeholder*="Пароль"]', PW)
    pg.fill('input[placeholder*="Повторите"]', PW)
    pg.click('button:has-text("Создать аккаунт")')
    pg.wait_for_url("**/meetings", timeout=15000)
    pg.wait_for_timeout(1200)
    log("   после регистрации открылись Встречи")
    pg.screenshot(path=SHOTS + r"\t1-meetings-empty.png")

    log("3. Создаю проект «Верса»")
    pg.goto(BASE + "/projects")
    pg.click('button:has-text("Проект")')
    pg.fill('input[placeholder*="Название"]', "Верса")
    pg.click('button:has-text("Сохранить")')
    pg.wait_for_timeout(900)
    pg.screenshot(path=SHOTS + r"\t2-projects.png")
    assert "Верса" in pg.content(), "проект не появился"
    log("   проект создан")

    log("4. Создаю встречу из текста (без ключа OpenAI — ожидаем понятную ошибку)")
    pg.goto(BASE + "/meetings")
    pg.click('button:has-text("Новая встреча")')
    pg.click('button:has-text("У меня есть текст")')
    pg.fill(
        "textarea",
        "Встреча с клиентом Верса. Утвердили палитру и структуру главной. "
        "Смета на доработку 45000 рублей, дедлайн 20 декабря. "
        "Задача: отправить прототип главной до пятницы. Задача: выставить счёт на предоплату.",
    )
    pg.click('button:has-text("Сохранить и проанализировать")')
    pg.wait_for_timeout(2000)
    pg.screenshot(path=SHOTS + r"\t3-meeting-processing.png")
    pg.wait_for_timeout(4000)
    pg.screenshot(path=SHOTS + r"\t4-meeting-error-expected.png")
    body = pg.content()
    if "Ключ OpenAI" in body or "Ошибка" in body:
        log("   встреча создана, статус ошибки понятный (ключа нет — так и задумано)")
    else:
        log("   ВНИМАНИЕ: не увидели статус обработки/ошибки")

    log("5. Задачи: создаю вручную и отмечаю сделанной")
    pg.goto(BASE + "/tasks")
    pg.click('button:has-text("Задача")')
    pg.fill('input[placeholder*="Название"]', "Позвонить Вере по смете")
    pg.click('button:has-text("Сохранить")')
    pg.wait_for_timeout(900)
    pg.screenshot(path=SHOTS + r"\t5-tasks.png")
    assert "Позвонить Вере" in pg.content(), "задача не появилась"
    pg.click('button[title="Отметить сделанным"]')
    pg.wait_for_timeout(900)
    pg.screenshot(path=SHOTS + r"\t6-tasks-done.png")
    log("   задача создана и отмечена")

    log("6. Настройки: убеждаемся, что форма ключа есть")
    pg.goto(BASE + "/settings")
    pg.wait_for_timeout(800)
    pg.screenshot(path=SHOTS + r"\t7-settings.png")
    assert "Ключ OpenAI" in pg.content()
    log("   настройки ок")

    log("7. Выход и второй аккаунт — проверка изоляции")
    pg.click('button[title="Выйти"]')
    pg.wait_for_url("**/login", timeout=10000)
    pg.goto(BASE + "/register")
    pg.fill('input[type="email"]', EMAIL2)
    pg.fill('input[placeholder*="Пароль"]', PW)
    pg.fill('input[placeholder*="Повторите"]', PW)
    pg.click('button:has-text("Создать аккаунт")')
    pg.wait_for_url("**/meetings", timeout=15000)
    pg.wait_for_timeout(1000)
    body = pg.content()
    assert "Верса" not in body, "УТЕЧКА: второй аккаунт видит проект первого!"
    pg.goto(BASE + "/tasks")
    pg.wait_for_timeout(700)
    assert "Позвонить Вере" not in pg.content(), "УТЕЧКА: задачи видны второму!"
    pg.screenshot(path=SHOTS + r"\t8-second-account.png")
    log("   изоляция аккаунтов подтверждена")

    log("8. Повторный вход первым аккаунтом")
    pg.click('button[title="Выйти"]')
    pg.wait_for_url("**/login", timeout=10000)
    pg.fill('input[type="email"]', EMAIL1)
    pg.fill('input[placeholder*="Пароль"]', PW)
    pg.click('button:has-text("Войти")')
    pg.wait_for_url("**/meetings", timeout=15000)
    pg.wait_for_timeout(900)
    pg.goto(BASE + "/projects")
    pg.wait_for_timeout(900)
    assert "Верса" in pg.content(), "после повторного входа данные не видны"
    log("   данные первого аккаунта на месте")

    b.close()
    log("ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ")
