<?php
/**
 * Plugin Name: CodePress IDE
 * Plugin URI: https://yapacdev.com/
 * Description: A full-screen, VS Code-inspired code editor and development workspace.
 * Version: 1.0.0
 * Author: Yapacdev
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * License:     GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: codepress-ide
 */
if (!defined('ABSPATH')) { exit; }

define('CODEPRESS_IDE_VERSION', '1.0.0');
define('CODEPRESS_IDE_DIR', plugin_dir_path(__FILE__));
define('CODEPRESS_IDE_URL', plugin_dir_url(__FILE__));
require_once CODEPRESS_IDE_DIR . 'includes/class-codepress-ide.php';
add_action('plugins_loaded', static function () { CodePress_IDE::instance(); });
