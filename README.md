# Cleenr

Cleenr is a disk cleanup and storage app for macOS. It maps what fills your disk, finds caches, developer
files, large and duplicate files, and moves what you choose to the Trash so you can restore it.

This repository only hosts the website at **[supr-design.github.io/Cleenr-releases](https://supr-design.github.io/Cleenr-releases/)**
and the signed installer it offers. The source code is not public.

## Download

Download the latest **[Cleenr.pkg](https://supr-design.github.io/Cleenr-releases/downloads/Cleenr.pkg)** from the website.

- Requires macOS 15.6 or later, on Apple Silicon or Intel.
- The app and installer are signed with a Developer ID and notarized by Apple.
- Cleenr checks [latest.json](https://supr-design.github.io/Cleenr-releases/latest.json) once a day and tells you when a new version is out.

The website and `latest.json` list the installer's SHA-256 checksum. To check a download:

```bash
shasum -a 256 ~/Downloads/Cleenr.pkg
pkgutil --check-signature ~/Downloads/Cleenr.pkg
```

## Before you clean up

Cleenr is provided without warranty. Removing files can cause data loss or stop apps from working. Back up
important files and review your selections before deleting. Permanent deletion skips the Trash.

## Permissions

Cleenr reads nothing until you press Scan. macOS then asks for access to folders such as Desktop, Documents
and Downloads. Granting Full Disk Access in System Settings answers all of those at once.
