"""List and delete Audiobookshelf library files for the admin Library Files view."""

from __future__ import annotations

from pathlib import Path
from typing import Any
from urllib.parse import quote

from shelfmark.core.library_providers.audiobookshelf import (
    _ITEMS_PAGE_LIMIT,
    _REQUEST_TIMEOUT,
    _config,
    _session,
)
from shelfmark.core.logger import setup_logger

logger = setup_logger(__name__)

NOT_CONFIGURED_MESSAGE = "Set the Audiobookshelf URL and token first."


class LibraryFilesNotConfiguredError(RuntimeError):
    """Audiobookshelf is not configured, so the file list cannot be read."""


class LibraryItemNotFoundError(LookupError):
    """The requested Audiobookshelf item does not exist."""


class LibraryFilesForbiddenError(PermissionError):
    """Audiobookshelf refused the delete request."""


def _item_kinds(media: dict[str, Any]) -> list[str]:
    kinds: list[str] = []
    if media.get("ebookFormat") or media.get("ebookFile"):
        kinds.append("ebook")
    if media.get("numAudioFiles") or media.get("duration") or media.get("audioFiles"):
        kinds.append("audiobook")
    if not kinds:
        kinds.append("audiobook")
    return kinds


def _item_to_file(item: dict[str, Any], library_id: str, library_name: str) -> dict[str, Any]:
    media = item.get("media") or {}
    meta = media.get("metadata") or {}
    path = str(item.get("path") or "")
    title = str(meta.get("title") or "").strip() or (Path(path).name if path else "Unknown title")
    authors = meta.get("authors")
    if isinstance(authors, list):
        author = ", ".join(
            str(author.get("name") or "").strip()
            for author in authors
            if isinstance(author, dict) and str(author.get("name") or "").strip()
        )
    else:
        author = str(meta.get("authorName") or "").strip()
    kinds = _item_kinds(media)
    file_format = str(
        media.get("ebookFormat") or ("Audiobook" if "audiobook" in kinds else "")
    ).strip()
    return {
        "id": str(item.get("id") or ""),
        "libraryId": library_id,
        "libraryName": library_name,
        "title": title,
        "author": author,
        "kinds": kinds,
        "format": file_format,
        "path": path,
        "relPath": str(item.get("relPath") or ""),
        "size": item.get("size") or media.get("size") or 0,
        "duration": media.get("duration") or 0,
        "missing": bool(item.get("isMissing")),
        "invalid": bool(item.get("isInvalid")),
        "addedAt": item.get("addedAt") or 0,
    }


def list_library_files() -> list[dict[str, Any]]:
    """List all ebook and audiobook items from the configured Audiobookshelf libraries."""
    _enabled, url, token, lib_ids = _config(None)
    if not url or not token:
        raise LibraryFilesNotConfiguredError(NOT_CONFIGURED_MESSAGE)

    session = _session(url, token)
    response = session.get(f"{url}/api/libraries", timeout=_REQUEST_TIMEOUT)
    response.raise_for_status()
    libraries = response.json().get("libraries", [])
    if not isinstance(libraries, list):
        msg = "Audiobookshelf returned an unexpected library list"
        raise TypeError(msg)

    selected: list[dict[str, Any]] = []
    for library in libraries:
        if not isinstance(library, dict):
            continue
        lib_id = str(library.get("id") or "")
        if not lib_id:
            continue
        if lib_ids:
            if lib_id in lib_ids:
                selected.append(library)
        elif library.get("mediaType") == "book":
            selected.append(library)

    items: list[dict[str, Any]] = []
    for library in selected:
        lib_id = str(library.get("id") or "")
        library_name = str(library.get("name") or "Library")
        page = 0
        while True:
            response = session.get(
                f"{url}/api/libraries/{quote(lib_id, safe='')}/items",
                params={"limit": _ITEMS_PAGE_LIMIT, "page": page},
                timeout=_REQUEST_TIMEOUT,
            )
            response.raise_for_status()
            payload = response.json()
            results = payload.get("results") if isinstance(payload, dict) else None
            if not isinstance(results, list):
                msg = f"Audiobookshelf's item list for library {lib_id} has an unexpected shape"
                raise TypeError(msg)
            total = int(payload.get("total", 0) or 0)
            items.extend(
                _item_to_file(item, lib_id, library_name)
                for item in results
                if isinstance(item, dict)
            )
            page += 1
            if not results or page * _ITEMS_PAGE_LIMIT >= total:
                break

    items.sort(key=lambda entry: (entry["title"].casefold(), entry["author"].casefold()))
    return items


def delete_library_file(item_id: str) -> None:
    """Delete an Audiobookshelf item and its files via the Audiobookshelf API."""
    _enabled, url, token, _lib_ids = _config(None)
    if not url or not token:
        raise LibraryFilesNotConfiguredError(NOT_CONFIGURED_MESSAGE)
    if not item_id or "/" in item_id or "\\" in item_id:
        raise LibraryItemNotFoundError(item_id)

    session = _session(url, token)
    response = session.delete(
        f"{url}/api/items/{quote(item_id, safe='')}",
        params={"hard": 1},
        timeout=_REQUEST_TIMEOUT,
    )
    if response.status_code == 404:
        raise LibraryItemNotFoundError(item_id)
    if response.status_code == 403:
        raise LibraryFilesForbiddenError(
            "Audiobookshelf refused the delete request: the API token needs delete permission."
        )
    response.raise_for_status()
    from shelfmark.core import library_index

    library_index.clear_provider_cache("audiobookshelf")
