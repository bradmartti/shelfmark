"""Admin routes for browsing and deleting Audiobookshelf library files."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from flask import jsonify

from shelfmark.core import library_files
from shelfmark.core.logger import setup_logger

if TYPE_CHECKING:
    from collections.abc import Callable

    from flask import Flask
    from flask.typing import ResponseReturnValue

logger = setup_logger(__name__)
_OPERATIONAL_ERRORS = (OSError, RuntimeError, TypeError, ValueError)


def register_library_files_routes(
    app: Flask, require_admin: Callable[[Callable[..., Any]], Callable[..., Any]]
) -> None:
    @app.route("/api/admin/library/files", methods=["GET"])
    @require_admin
    def admin_library_files() -> ResponseReturnValue:
        try:
            return jsonify({"items": library_files.list_library_files()})
        except library_files.LibraryFilesNotConfiguredError:
            return jsonify({"error": library_files.NOT_CONFIGURED_MESSAGE}), 400
        except _OPERATIONAL_ERRORS as exc:
            logger.warning("Library files: failed to read Audiobookshelf: %s", exc)
            return jsonify({"error": "Could not read the Audiobookshelf library."}), 503

    @app.route("/api/admin/library/files/<path:item_id>", methods=["DELETE"])
    @require_admin
    def admin_library_file_delete(item_id: str) -> ResponseReturnValue:
        try:
            library_files.delete_library_file(item_id)
            return jsonify({"status": "deleted", "id": item_id})
        except library_files.LibraryFilesNotConfiguredError:
            return jsonify({"error": library_files.NOT_CONFIGURED_MESSAGE}), 400
        except library_files.LibraryItemNotFoundError:
            return jsonify({"error": "Library item not found"}), 404
        except library_files.LibraryFilesForbiddenError as exc:
            return jsonify({"error": str(exc)}), 502
        except _OPERATIONAL_ERRORS as exc:
            logger.warning("Library files: delete failed for %s: %s", item_id, exc)
            return jsonify({"error": "Could not delete the library file."}), 503
