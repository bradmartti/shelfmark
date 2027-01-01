"""Library Files settings tab registration.

Registers the admin-facing file manager for Audiobookshelf ebooks and audiobooks.
The list and delete actions are handled by a custom frontend component.
"""

from shelfmark.core.settings_registry import (
    CustomComponentField,
    HeadingField,
    SettingsField,
    register_settings,
)


@register_settings("library_files", "Library Files", icon="folder", order=9)
def library_files_settings() -> list[SettingsField]:
    """Admin library file management tab - rendered as a custom frontend component."""
    return [
        HeadingField(
            key="library_files_heading",
            title="Library Files",
            description=(
                "Browse every ebook and audiobook synced from Audiobookshelf and delete "
                "files from the server."
            ),
        ),
        CustomComponentField(
            key="library_files_management",
            component="library_files",
            wrap_in_field_wrapper=False,
        ),
    ]
