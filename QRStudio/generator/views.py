"""
Views for the QR Studio generator app.

Handles homepage rendering, dynamic QR code preview generation,
and PNG/JPG image downloads for website URLs and social media profile links
using qrcode and Pillow.
"""

import base64
import io
import json
import re
from urllib.parse import urlparse

import qrcode
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.http import HttpResponse, JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_GET, require_POST
from PIL import Image

HEX_COLOR_PATTERN = re.compile(r"^#[0-9A-Fa-f]{6}$")
HANDLE_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
TIKTOK_HANDLE_PATTERN = re.compile(r"^[A-Za-z0-9._]{2,32}$")
MAX_INPUT_LENGTH = 2000

SIZE_OPTIONS = [
    {"value": 256, "label": "Small", "detail": "256 × 256 px"},
    {"value": 384, "label": "Medium", "detail": "384 × 384 px"},
    {"value": 512, "label": "Large", "detail": "512 × 512 px"},
    {"value": 768, "label": "HD", "detail": "768 × 768 px"},
]
ALLOWED_SIZES = {option["value"] for option in SIZE_OPTIONS}
ALLOWED_FORMATS = {"png", "jpg", "jpeg"}

PLATFORMS = [
    {
        "id": "url",
        "name": "Website",
        "icon": "bi-globe2",
        "accent": "#4F46E5",
        "label": "Website URL",
        "input_type": "url",
        "prefix": "",
        "placeholder": "https://example.com",
        "hint": "Paste any website link (e.g., https://example.com) or a domain like example.com.",
        "base_url": "",
        "domains": [],
    },
    {
        "id": "instagram",
        "name": "Instagram",
        "icon": "bi-instagram",
        "accent": "#E1306C",
        "label": "Instagram ID or Profile URL",
        "input_type": "text",
        "prefix": "instagram.com/",
        "placeholder": "your_username",
        "hint": "Enter your Instagram username (with or without @) or paste your full profile link.",
        "base_url": "https://instagram.com/{value}",
        "domains": ["instagram.com"],
    },
    {
        "id": "snapchat",
        "name": "Snapchat",
        "icon": "bi-snapchat",
        "accent": "#D97706",
        "label": "Snapchat ID or Profile URL",
        "input_type": "text",
        "prefix": "snapchat.com/add/",
        "placeholder": "your_snap_id",
        "hint": "Enter your Snapchat username or paste your full Snapchat profile link.",
        "base_url": "https://www.snapchat.com/add/{value}",
        "domains": ["snapchat.com"],
    },
    {
        "id": "whatsapp",
        "name": "WhatsApp",
        "icon": "bi-whatsapp",
        "accent": "#16A34A",
        "label": "WhatsApp Number or Link",
        "input_type": "tel",
        "prefix": "wa.me/",
        "placeholder": "919876543210",
        "hint": "Enter phone number with country code (digits only, e.g., 919876543210) or a wa.me link.",
        "base_url": "https://wa.me/{value}",
        "domains": ["wa.me", "whatsapp.com"],
    },
    {
        "id": "youtube",
        "name": "YouTube",
        "icon": "bi-youtube",
        "accent": "#DC2626",
        "label": "YouTube Handle or Channel URL",
        "input_type": "text",
        "prefix": "youtube.com/@",
        "placeholder": "yourchannel",
        "hint": "Enter your YouTube handle (with or without @) or paste your channel URL.",
        "base_url": "https://www.youtube.com/@{value}",
        "domains": ["youtube.com", "youtu.be"],
    },
    {
        "id": "twitter",
        "name": "X / Twitter",
        "icon": "bi-twitter-x",
        "accent": "#0F172A",
        "label": "X (Twitter) Handle or Profile URL",
        "input_type": "text",
        "prefix": "x.com/",
        "placeholder": "yourhandle",
        "hint": "Enter your X/Twitter username (with or without @) or paste your profile URL.",
        "base_url": "https://x.com/{value}",
        "domains": ["x.com", "twitter.com"],
    },
    {
        "id": "linkedin",
        "name": "LinkedIn",
        "icon": "bi-linkedin",
        "accent": "#0A66C2",
        "label": "LinkedIn ID or Profile URL",
        "input_type": "text",
        "prefix": "linkedin.com/in/",
        "placeholder": "your-name",
        "hint": "Enter your LinkedIn username, company/slug, or paste your full LinkedIn URL.",
        "base_url": "https://www.linkedin.com/in/{value}",
        "domains": ["linkedin.com"],
    },
    {
        "id": "facebook",
        "name": "Facebook",
        "icon": "bi-facebook",
        "accent": "#1877F2",
        "label": "Facebook ID or Profile URL",
        "input_type": "text",
        "prefix": "facebook.com/",
        "placeholder": "your.profile",
        "hint": "Enter your Facebook username/page ID or paste your full profile URL.",
        "base_url": "https://www.facebook.com/{value}",
        "domains": ["facebook.com", "fb.com"],
    },
    {
        "id": "telegram",
        "name": "Telegram",
        "icon": "bi-telegram",
        "accent": "#0284C7",
        "label": "Telegram Username or Link",
        "input_type": "text",
        "prefix": "t.me/",
        "placeholder": "your_telegram",
        "hint": "Enter your Telegram username (with or without @) or paste your t.me link.",
        "base_url": "https://t.me/{value}",
        "domains": ["t.me", "telegram.me", "telegram.org"],
    },
    {
        "id": "github",
        "name": "GitHub",
        "icon": "bi-github",
        "accent": "#1E293B",
        "label": "GitHub Username or Profile URL",
        "input_type": "text",
        "prefix": "github.com/",
        "placeholder": "octocat",
        "hint": "Enter your GitHub username (with or without @) or paste your profile/repo link.",
        "base_url": "https://github.com/{value}",
        "domains": ["github.com"],
    },
    {
        "id": "tiktok",
        "name": "TikTok",
        "icon": "bi-tiktok",
        "accent": "#111827",
        "label": "TikTok ID or Profile URL",
        "input_type": "text",
        "prefix": "tiktok.com/@",
        "placeholder": "your_tiktok",
        "hint": "Enter your TikTok username (with or without @) or paste your profile link.",
        "base_url": "https://www.tiktok.com/@{value}",
        "domains": ["tiktok.com"],
    },
    {
        "id": "pinterest",
        "name": "Pinterest",
        "icon": "bi-pinterest",
        "accent": "#E60023",
        "label": "Pinterest ID or Profile URL",
        "input_type": "text",
        "prefix": "pinterest.com/",
        "placeholder": "your_board_user",
        "hint": "Enter your Pinterest username or paste your full profile link.",
        "base_url": "https://www.pinterest.com/{value}",
        "domains": ["pinterest.com", "pin.it"],
    },
]
PLATFORM_MAP = {platform["id"]: platform for platform in PLATFORMS}

FOREGROUND_PRESETS = [
    {"hex": "#0F172A", "name": "Midnight"},
    {"hex": "#4F46E5", "name": "Indigo"},
    {"hex": "#7C3AED", "name": "Violet"},
    {"hex": "#0284C7", "name": "Ocean"},
    {"hex": "#059669", "name": "Emerald"},
]

BACKGROUND_PRESETS = [
    {"hex": "#FFFFFF", "name": "Pure White"},
    {"hex": "#F5F3FF", "name": "Soft Lavender"},
    {"hex": "#EFF6FF", "name": "Ice Blue"},
    {"hex": "#FEF3C7", "name": "Warm Cream"},
]


def _parse_payload(request):
    """Extract parameters from either a JSON request body or form POST data."""
    if request.content_type and "application/json" in request.content_type:
        try:
            body = json.loads(request.body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError("Invalid JSON payload.") from exc
        if not isinstance(body, dict):
            raise ValueError("Invalid request format.")
        return body
    return request.POST


def _relative_luminance(hex_color):
    """Compute WCAG relative luminance for a 6-digit hex color."""
    hex_value = hex_color.lstrip("#")
    channels = []
    for index in (0, 2, 4):
        channel = int(hex_value[index : index + 2], 16) / 255.0
        if channel <= 0.03928:
            channels.append(channel / 12.92)
        else:
            channels.append(((channel + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def _contrast_ratio(fg_color, bg_color):
    """Return the WCAG contrast ratio between two hex colors."""
    lum_fg = _relative_luminance(fg_color)
    lum_bg = _relative_luminance(bg_color)
    lighter = max(lum_fg, lum_bg)
    darker = min(lum_fg, lum_bg)
    return (lighter + 0.05) / (darker + 0.05)


def _validate_http_url(candidate, allowed_domains=None, platform_name="Website"):
    """Validate an http/https URL and optionally ensure it matches a platform domain."""
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Only http:// and https:// URLs are supported.")

    validator = URLValidator(schemes=["http", "https"])
    try:
        validator(candidate)
    except ValidationError as exc:
        raise ValueError(
            f"Please enter a valid {platform_name} URL (e.g., https://example.com)."
        ) from exc

    if allowed_domains:
        hostname = (parsed.hostname or "").lower()
        if not any(
            hostname == domain or hostname.endswith(f".{domain}")
            for domain in allowed_domains
        ):
            expected = " or ".join(allowed_domains)
            raise ValueError(
                f"That link does not look like a {platform_name} URL ({expected}). "
                f"Please paste a valid {platform_name} link or enter just your ID."
            )
    return candidate


def _normalize_platform_input(platform, raw_data):
    """Convert a social media ID/number or full profile URL into a canonical link."""
    mode = platform["id"]
    name = platform["name"]
    allowed_domains = platform["domains"]

    if mode == "url":
        if any(ch.isspace() for ch in raw_data):
            raise ValueError(
                "Please enter a valid website URL without spaces (e.g., https://example.com)."
            )
        candidate = raw_data if "://" in raw_data else f"https://{raw_data}"
        return _validate_http_url(candidate, platform_name="website")

    # Detect if the user pasted a full URL or domain link for this platform
    lowered = raw_data.lower()
    looks_like_url = (
        "://" in raw_data
        or lowered.startswith("www.")
        or any(
            lowered.startswith(f"{domain}/") or lowered == domain
            for domain in allowed_domains
        )
    )
    if looks_like_url:
        if any(ch.isspace() for ch in raw_data):
            raise ValueError(f"Please enter a valid {name} URL without spaces.")
        candidate = raw_data if "://" in raw_data else f"https://{raw_data}"
        return _validate_http_url(
            candidate, allowed_domains=allowed_domains, platform_name=name
        )

    # Otherwise normalize as a platform username, handle, or phone number
    if mode == "whatsapp":
        digits = re.sub(r"[\s+\-()]", "", raw_data)
        if not digits.isdigit() or not (7 <= len(digits) <= 15):
            raise ValueError(
                "Please enter a valid WhatsApp phone number with country code "
                "(7 to 15 digits, e.g., 919876543210)."
            )
        return f"https://wa.me/{digits}"

    if mode == "linkedin":
        cleaned = raw_data.strip().lstrip("@").strip("/")
        if cleaned.startswith(("in/", "company/")):
            prefix, _, slug = cleaned.partition("/")
            if not HANDLE_PATTERN.match(slug):
                raise ValueError("Please enter a valid LinkedIn ID or profile URL.")
            return f"https://www.linkedin.com/{prefix}/{slug}"
        if not HANDLE_PATTERN.match(cleaned):
            raise ValueError(
                "Please enter a valid LinkedIn ID (letters, numbers, -, _, .) "
                "or paste your full profile URL."
            )
        return f"https://www.linkedin.com/in/{cleaned}"

    cleaned = raw_data.strip().lstrip("@").strip("/")
    if mode == "tiktok":
        if not TIKTOK_HANDLE_PATTERN.match(cleaned):
            raise ValueError(
                "Please enter a valid TikTok username (2–32 letters, numbers, dots, or underscores)."
            )
        return platform["base_url"].format(value=cleaned)

    if not HANDLE_PATTERN.match(cleaned) or ".." in cleaned:
        raise ValueError(
            f"Please enter a valid {name} ID (no spaces or special symbols) "
            f"or paste your full {name} profile URL."
        )
    return platform["base_url"].format(value=cleaned)


def _validate_qr_params(payload):
    """Validate and normalize QR generation parameters."""
    raw_data = str(payload.get("data", "")).strip()
    mode = str(payload.get("mode", "url")).strip().lower()
    fg_color = str(payload.get("fg_color", "#4F46E5")).strip().upper()
    bg_color = str(payload.get("bg_color", "#FFFFFF")).strip().upper()
    raw_size = payload.get("size", 384)

    if mode not in PLATFORM_MAP:
        raise ValueError("Please select a valid platform option.")

    platform = PLATFORM_MAP[mode]

    if not raw_data:
        if mode == "url":
            raise ValueError("Please enter a website URL before generating a QR code.")
        if mode == "whatsapp":
            raise ValueError("Please enter a WhatsApp phone number or link.")
        raise ValueError(
            f"Please enter your {platform['name']} ID or profile link before generating a QR code."
        )

    if len(raw_data) > MAX_INPUT_LENGTH:
        raise ValueError(
            f"Input is too long ({len(raw_data)} characters). "
            f"Please keep it under {MAX_INPUT_LENGTH} characters."
        )

    normalized_data = _normalize_platform_input(platform, raw_data)

    if not HEX_COLOR_PATTERN.match(fg_color):
        raise ValueError("Please choose a valid hexadecimal foreground color.")

    if not HEX_COLOR_PATTERN.match(bg_color):
        raise ValueError("Please choose a valid hexadecimal background color.")

    if fg_color == bg_color:
        raise ValueError(
            "Foreground and background colors cannot be the same. "
            "Please pick contrasting colors so your QR code can be scanned."
        )

    try:
        size = int(raw_size)
    except (TypeError, ValueError) as exc:
        raise ValueError("Please select a valid QR code size.") from exc

    if size not in ALLOWED_SIZES:
        raise ValueError("Selected size is not supported.")

    contrast = _contrast_ratio(fg_color, bg_color)
    warning = None
    if contrast < 3.0:
        warning = (
            "Low color contrast detected. Dark foreground and light background "
            "colors work best for reliable scanning."
        )

    return {
        "data": normalized_data,
        "mode": mode,
        "platform_name": platform["name"],
        "platform_icon": platform["icon"],
        "fg_color": fg_color,
        "bg_color": bg_color,
        "size": size,
        "contrast": round(contrast, 2),
        "warning": warning,
    }


def _build_qr_image(data, fg_color, bg_color, size):
    """Generate a crisp RGB Pillow image for the given QR data and styling."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)

    qr_image = qr.make_image(fill_color=fg_color, back_color=bg_color).convert("RGB")
    if qr_image.size != (size, size):
        qr_image = qr_image.resize((size, size), resample=Image.Resampling.NEAREST)
    return qr_image


@require_GET
def home(request):
    """Render the QR Studio homepage."""
    context = {
        "platforms": PLATFORMS,
        "size_options": SIZE_OPTIONS,
        "foreground_presets": FOREGROUND_PRESETS,
        "background_presets": BACKGROUND_PRESETS,
        "max_input_length": MAX_INPUT_LENGTH,
        "default_mode": "instagram",
        "default_fg": "#4F46E5",
        "default_bg": "#FFFFFF",
        "default_size": 384,
    }
    return render(request, "index.html", context)


@require_POST
def generate_qr(request):
    """Generate a dynamic QR code and return it as a base64-encoded PNG data URL."""
    try:
        payload = _parse_payload(request)
        params = _validate_qr_params(payload)
        image = _build_qr_image(
            data=params["data"],
            fg_color=params["fg_color"],
            bg_color=params["bg_color"],
            size=params["size"],
        )
    except ValueError as exc:
        return JsonResponse({"success": False, "error": str(exc)}, status=400)
    except Exception:
        return JsonResponse(
            {
                "success": False,
                "error": "Something went wrong while generating your QR code. Please try again.",
            },
            status=500,
        )

    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    encoded_image = base64.b64encode(buffer.getvalue()).decode("ascii")

    return JsonResponse(
        {
            "success": True,
            "message": f"{params['platform_name']} QR code generated successfully!",
            "warning": params["warning"],
            "image": f"data:image/png;base64,{encoded_image}",
            "meta": {
                "data": params["data"],
                "mode": params["mode"],
                "platform_name": params["platform_name"],
                "platform_icon": params["platform_icon"],
                "size": params["size"],
                "fg_color": params["fg_color"],
                "bg_color": params["bg_color"],
                "contrast": params["contrast"],
                "length": len(params["data"]),
            },
        }
    )


@require_POST
def download_qr(request):
    """Generate and stream the QR code as a downloadable PNG or JPG file."""
    try:
        payload = _parse_payload(request)
        params = _validate_qr_params(payload)
        file_format = str(payload.get("format", "png")).strip().lower()
        if file_format not in ALLOWED_FORMATS:
            raise ValueError("Unsupported download format. Please choose PNG or JPG.")

        image = _build_qr_image(
            data=params["data"],
            fg_color=params["fg_color"],
            bg_color=params["bg_color"],
            size=params["size"],
        )
    except ValueError as exc:
        return JsonResponse({"success": False, "error": str(exc)}, status=400)
    except Exception:
        return JsonResponse(
            {
                "success": False,
                "error": "Could not prepare your QR code download. Please try again.",
            },
            status=500,
        )

    buffer = io.BytesIO()
    if file_format == "png":
        image.save(buffer, format="PNG")
        content_type = "image/png"
        extension = "png"
    else:
        # Ensure RGB mode before JPEG conversion via Pillow
        rgb_image = image.convert("RGB")
        rgb_image.save(buffer, format="JPEG", quality=95)
        content_type = "image/jpeg"
        extension = "jpg"

    buffer.seek(0)
    filename = f"qr-studio-{params['mode']}-{params['size']}px.{extension}"
    response = HttpResponse(buffer.getvalue(), content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Cache-Control"] = "no-store"
    return response
