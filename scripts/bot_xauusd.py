import MetaTrader5 as mt5
import time
import requests
import datetime

# ================== CONFIGURATION ==================
ACCOUNT    = 374944681
PASSWORD   = "YOVIEmuham25."
SERVER     = "valetax-mt5-yb1"

# Grid Trading Setting
LOT_SIZE   = 0.01
STEP       = 5          # berapa lot yang ditambah tiap grid
MAX_GRID   = 20         # maksimal grid (total 20 lot)

# Telegram Notification
TELEGRAM_TOKEN = "YOUR_BOT_TOKEN_HERE"
TELEGRAM_CHAT_ID = "YOUR_CHAT_ID_HERE"

# ================== FUNCTIONS ==================
def send_telegram(msg):
    url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": msg,
        "parse_mode": "HTML",
        "disable_web_page_preview": True
    }
    try:
        requests.post(url, json=payload, timeout=10)
    except:
        pass

def login_mt5():
    mt5.initialize()
    authorized = mt5.login(ACCOUNT, password=PASSWORD, server=SERVER)
    if authorized:
        print("✅ Login MT5 Berhasil")
        info = mt5.account_info()
        print(f"   Balance: {info.balance} {info.currency}")
        return True
    else:
        print("❌ Login MT5 Gagal")
        print("   Error:", mt5.last_error())
        return False

def close_position(pos):
    """Tutup posisi tertentu"""
    mt5.order_send({
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": "XAUUSD",
        "volume": pos.volume,
        "type": pos.type,
        "position": pos.ticket,
        "price": mt5.symbol_info_tick("XAUUSD").bid if pos.type == mt5.ORDER_TYPE_BUY else mt5.symbol_info_tick("XAUUSD").ask,
        "deviation": 20,
        "magic": 20241006,
        "comment": "XAUUSD Bot",
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC,
    })

def grid_trading():
    # Cek posisi terbuka saat ini
    open_positions = mt5.positions_get(symbol="XAUUSD")
    if open_positions:
        for pos in open_positions:
            print(f"Posisi terbuka: {pos.ticket} | Type: {'BUY' if pos.type==1 else 'SELL'} | Volume: {pos.volume}")
    else:
        print("Tidak ada posisi terbuka")

    # Logic Grid Trading sederhana (bisa dikembangkan)
    tick = mt5.symbol_info_tick("XAUUSD")
    if not tick:
        return

    # Contoh: Otomatis grid beli jika turun
    # Di sini bisa ditambahkan logika lebih kompleks

# ================== MAIN ==================
if __name__ == "__main__":
    if not login_mt5():
        print("Tidak bisa melanjutkan.")
        exit(1)

    print("🚀 Bot XAU/USD Grid Trading Dimulai...")

    while True:
        try:
            send_telegram(f"XAUUSD Update <b>{datetime.datetime.now().strftime('%H:%M')}</b>")
            grid_trading()

            # Pause 60 detik
            time.sleep(60)

        except Exception as e:
            print(f"Error: {e}")
            time.sleep(5)

    mt5.shutdown()