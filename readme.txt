=== CodePress IDE ===
Contributors: yapacdev
Tags: code editor, file manager, developer tools, monaco, ide
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A full-screen, VS Code-inspired code editor and development workspace for WordPress.

== Description ==

CodePress IDE is a full-screen development environment and code editor for WordPress sites.

**Features**

* Full-screen development workspace
* WordPress-root file explorer with lazy-loaded folders
* Monaco editor with language highlighting
* Multiple open tabs and unsaved-change indicators
* Save with Ctrl/Cmd+S
* Search, create, or upload files and folders
* Secured REST endpoints for listing, reading, saving, creating, and deleting files
* Automatic timestamped pre-save backups in wp-content/uploads/codepress-ide-backups
* Capability checks, REST nonce authentication, path traversal and symlink checks
* Sensitive configuration files such as wp-config.php are blocked

**Requirements**

* WordPress 6.2+ and PHP 7.4+
* Administrator account with the manage_options capability

== External services ==

This plugin loads third-party assets from external servers in the admin screen:

* Monaco Editor, served from cdnjs (cdnjs.cloudflare.com). Used to provide the code editor. Terms: https://cdnjs.com/ / Privacy: https://www.cloudflare.com/privacypolicy/
* Google Fonts (fonts.googleapis.com, fonts.gstatic.com). Used for UI fonts. Terms: https://policies.google.com/terms / Privacy: https://policies.google.com/privacy

== Installation ==

1. In WordPress, go to Plugins > Add New Plugin > Upload Plugin.
2. Upload the CodePress IDE ZIP and activate it.
3. Open CodePress from the WordPress admin menu.

== Security Notes ==

CodePress can edit executable PHP files. Restrict access to trusted administrators, use staging for changes, and keep reliable external backups. Backups are stored under uploads; configure your web server to block direct public access to that directory.

== Limitations ==

* File size limit: 2 MB.
* File types are limited to a built-in allowlist.

== Changelog ==

= 1.0.0 =
* Initial release.