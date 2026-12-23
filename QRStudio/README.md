# QR Studio — Modern QR Code Generator

**QR Studio** is a clean, responsive, full-stack QR Code Generator web application built with **Python Django**, **Bootstrap 5**, the **`qrcode`** library, and **Pillow**. Create customizable, scannable QR codes for your social media profiles (**Instagram, Snapchat, WhatsApp, YouTube, X/Twitter, LinkedIn, Facebook, Telegram, GitHub, TikTok, Pinterest**) and any **Website URL**, then download them instantly in **PNG** or **JPG** format.

---

## Features

- **12 Social & Link Platforms** — Dedicated options for Website URL, Instagram, Snapchat, WhatsApp, YouTube, X/Twitter, LinkedIn, Facebook, Telegram, GitHub, TikTok, and Pinterest. Enter just your ID/phone number (with or without `@`) or paste a full profile URL.
- **Live Link Preview** — See the exact profile URL your QR code will open as you type, plus a clickable link pill beneath the generated preview.
- **Custom Colors & Presets** — Choose any foreground and background color using color pickers, hex inputs, or curated swatches.
- **Live Contrast Check** — Instant WCAG contrast feedback helps ensure your QR codes remain easy to scan.
- **Multiple Resolutions** — Select Small (256 × 256), Medium (384 × 384), Large (512 × 512), or HD (768 × 768) output sizes with razor-sharp nearest-neighbor scaling.
- **PNG & JPG Downloads** — Dynamically generated on the backend using `qrcode` and converted with Pillow.
- **Validation & Feedback** — Clear client-side and server-side validation with helpful success, warning, and error messages.
- **Modern Responsive UI** — Clean SaaS design with soft purple-to-blue gradients, smooth transitions, and Bootstrap Icons for desktop, tablet, and mobile.
- **No Sign-up Required** — Instant, free, and ready to use without login or database clutter.

---

## Tech Stack

- **Frontend:** HTML5, CSS3, Bootstrap 5, Bootstrap Icons, Vanilla JavaScript
- **Backend:** Python 3, Django
- **QR Generation:** `qrcode`
- **Image Processing:** Pillow (`PIL`)
- **Database:** SQLite (default Django configuration)

---

## Project Structure

```text
QRStudio/
├── manage.py
├── QRStudio/
│   ├── __init__.py
│   ├── asgi.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
├── generator/
│   ├── __init__.py
│   ├── apps.py
│   ├── urls.py
│   └── views.py
├── templates/
│   └── index.html
├── static/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── script.js
│   └── images/
│       └── hero-illustration.svg
├── requirements.txt
└── README.md
```

---

## Installation & Setup

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd QRStudio
   ```

2. **Create and activate a virtual environment**
   - On Windows (PowerShell):
     ```powershell
     python -m venv venv
     .\venv\Scripts\Activate.ps1
     ```
   - On macOS / Linux:
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Apply Django migrations (initializes SQLite cleanly)**
   ```bash
   python manage.py migrate
   ```

5. **Run the development server**
   ```bash
   python manage.py runserver
   ```

6. **Open in your browser**
   Visit [http://127.0.0.1:8000/](http://127.0.0.1:8000/)

---

## Endpoints

| Method | URL | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Renders the QR Studio homepage |
| `POST` | `/generate/` | Validates input, generates a QR code dynamically, and returns a base64 PNG preview with metadata |
| `POST` | `/download/` | Generates and streams a downloadable PNG or JPG QR code image |

---

## License

This project is open source and free to use for learning, personal projects, and developer portfolios.
