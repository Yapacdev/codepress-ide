<?php
if (!defined('ABSPATH')) { exit; }

final class CodePress_IDE {
    private static $instance = null;
    private $root;
    private $backup_dir;
    private $blocked = array('wp-config.php', '.htaccess', '.htpasswd', 'php.ini', 'web.config');
    private $extensions = array('php','phtml','inc','js','jsx','ts','tsx','css','scss','less','html','htm','json','xml','txt','md','yml','yaml','sql','sh','svg','po','pot','mo','ini','conf','log');

    public static function instance() {
        if (self::$instance === null) { self::$instance = new self(); }
        return self::$instance;
    }
    private function fs() {
        global $wp_filesystem;
        if (empty($wp_filesystem)) {
            require_once ABSPATH . 'wp-admin/includes/file.php';
            WP_Filesystem();
        }
        return $wp_filesystem;
    }
    private function __construct() {
        $this->root = untrailingslashit(ABSPATH);
        $upload = wp_upload_dir();
        $this->backup_dir = trailingslashit($upload['basedir']) . 'codepress-ide-backups';
        add_action('admin_menu', array($this, 'menu'));
        add_action('admin_enqueue_scripts', array($this, 'assets'));
        add_action('rest_api_init', array($this, 'routes'));
        add_action('admin_head', array($this, 'browser_icon'));
    }
    public function menu() {
        add_menu_page('CodePress IDE', 'CodePress', 'manage_options', 'codepress-ide', array($this, 'render'), 'dashicons-editor-code', 3);
    }
    public function browser_icon() {
        if (isset($_GET['page']) && sanitize_key(wp_unslash($_GET['page'])) === 'codepress-ide') {
            echo '<link rel="icon" type="image/png" href="' . esc_url(CODEPRESS_IDE_URL . 'assets/icon.png') . '?ver=' . esc_attr(CODEPRESS_IDE_VERSION) . '" />';
        }
    }
    public function assets($hook) {
        if ($hook !== 'toplevel_page_codepress-ide') { return; }
        wp_enqueue_style('codepress-ide-style', CODEPRESS_IDE_URL . 'assets/css/ide.css', array(), CODEPRESS_IDE_VERSION);
        wp_enqueue_script('codepress-ide-monaco-loader', CODEPRESS_IDE_URL . 'assets/js/monaco-editor/0.58.0/loader.js', array(), '0.58.0', true);
        wp_enqueue_script('codepress-ide-app', CODEPRESS_IDE_URL . 'assets/js/ide.js', array('codepress-ide-monaco-loader'), CODEPRESS_IDE_VERSION, true);
        wp_localize_script('codepress-ide-app', 'CodePressConfig', array(
            'api' => esc_url_raw(rest_url('codepress-ide/v1/')),
            'nonce' => wp_create_nonce('wp_rest'),
            'home' => admin_url(),
            'siteName' => get_bloginfo('name'),
            'version' => CODEPRESS_IDE_VERSION,
            'icon' => CODEPRESS_IDE_URL . 'assets/icon.png',
            'monacoBase' => CODEPRESS_IDE_URL . 'assets/js/monaco-editor/0.58.0',
        ));
    }
    public function render() {
        if (!current_user_can('manage_options')) { wp_die(esc_html__('You do not have permission to access CodePress.', 'codepress-ide')); }
        echo '<div id="codepress-ide-app" class="codepress-ide-root"><div class="yi-loading" aria-label="Starting CodePress"></div></div>';
    }
    public function routes() {
        register_rest_route('codepress-ide/v1', '/tree', array('methods'=>'GET','callback'=>array($this,'tree'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/file', array('methods'=>'GET','callback'=>array($this,'read_file'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/file', array('methods'=>'PUT','callback'=>array($this,'save_file'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/create', array('methods'=>'POST','callback'=>array($this,'create_file'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/delete', array('methods'=>'POST','callback'=>array($this,'delete_file'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/move', array('methods'=>'POST','callback'=>array($this,'move_item'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/copy', array('methods'=>'POST','callback'=>array($this,'copy_item'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/upload', array('methods'=>'POST','callback'=>array($this,'upload_files'),'permission_callback'=>array($this,'permission')));
        register_rest_route('codepress-ide/v1', '/search', array('methods'=>'GET','callback'=>array($this,'search_files'),'permission_callback'=>array($this,'permission')));
    }
    // WordPress validates the X-WP-Nonce header during REST cookie authentication.
    public function permission() { return current_user_can('manage_options'); }
    private function error($message, $status=400) { return new WP_Error('codepress_ide_error', $message, array('status'=>$status)); }
    private function resolve($relative, $must_exist=true) {
        if (!is_string($relative) || strpos($relative, "\0") !== false) { return $this->error('Invalid path.'); }
        $relative = str_replace('\\', '/', ltrim($relative, '/'));
        // An empty relative path intentionally represents the WordPress root.
        if ($relative === '') { return $this->root; }
        $parts = explode('/', $relative);
        foreach ($parts as $part) { if ($part === '..' || $part === '.' || $part === '') { return $this->error('Invalid path segment.'); } }
        $candidate = $this->root . '/' . $relative;
        $parent = $must_exist ? $candidate : dirname($candidate);
        $real_parent = realpath($parent);
        $real_root = realpath($this->root);
        if ($real_parent === false || ($real_parent !== $real_root && strpos($real_parent, $real_root . DIRECTORY_SEPARATOR) !== 0)) { return $this->error('Path is outside the WordPress directory or does not exist.', 403); }
        if ($must_exist) { $real = realpath($candidate); if ($real === false || ($real !== $real_root && strpos($real, $real_root . DIRECTORY_SEPARATOR) !== 0)) { return $this->error('Invalid path.',403); } $candidate = $real; }
        if (is_link($candidate)) { return $this->error('Symbolic links are not supported.',403); }
        $base = basename($candidate);
        if (in_array(strtolower($base), $this->blocked, true) || $base === '.git' || strpos($relative, '.git/') === 0) { return $this->error('This protected file or directory cannot be accessed.',403); }
        return $candidate;
    }
    private function allowed_file($path) {
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        return in_array($ext, $this->extensions, true) && is_file($path) && !is_link($path);
    }
    public function tree($request) {
        $relative = (string) $request->get_param('path');
        $dir = $this->resolve($relative, true); if (is_wp_error($dir)) return $dir;
        if (!is_dir($dir) || !is_readable($dir)) return $this->error('Directory is not readable.',403);
        $items = array();
        try { $entries = new DirectoryIterator($dir); foreach ($entries as $entry) {
            if ($entry->isDot() || $entry->isLink()) continue;
            $name = $entry->getFilename(); if (in_array(strtolower($name), $this->blocked, true) || $name === '.git') continue;
            $path = ltrim(($relative ? $relative . '/' : '') . $name, '/');
            if ($entry->isDir()) $items[] = array('name'=>$name,'path'=>$path,'type'=>'directory');
            elseif ($this->allowed_file($entry->getPathname())) $items[] = array('name'=>$name,'path'=>$path,'type'=>'file','size'=>$entry->getSize());
        }} catch (Exception $e) { return $this->error('Unable to read this directory.',500); }
        usort($items, static function($a,$b){ if($a['type']!==$b['type']) return $a['type']==='directory'?-1:1; return strcasecmp($a['name'],$b['name']); });
        return rest_ensure_response(array('path'=>$relative,'items'=>$items));
    }
    public function read_file($request) {
        $relative = (string) $request->get_param('path'); $file = $this->resolve($relative, true); if (is_wp_error($file)) return $file;
        if (!$this->allowed_file($file) || !is_readable($file)) return $this->error('File type is not supported or file is not readable.',403);
        if (filesize($file) > 2 * 1024 * 1024) return $this->error('Files larger than 2 MB cannot be opened in this release.',413);
        $content = file_get_contents($file); if ($content === false) return $this->error('Unable to read file.',500);
        if (strpos($content, "\0") !== false) return $this->error('Binary files cannot be opened.',415);
        return rest_ensure_response(array('path'=>$relative,'content'=>$content,'language'=>strtolower(pathinfo($file, PATHINFO_EXTENSION))));
    }
    public function save_file($request) {
        $relative = (string) $request->get_param('path'); $content = $request->get_param('content');
        if (!is_string($content)) return $this->error('File content must be text.');
        $file = $this->resolve($relative, true); if (is_wp_error($file)) return $file;
        if (!$this->allowed_file($file) || !$this->fs()->is_writable($file)) return $this->error('File type is not supported or file is not writable.',403);
        if (strlen($content) > 2 * 1024 * 1024) return $this->error('Files larger than 2 MB cannot be saved.',413);
        if (!wp_mkdir_p($this->backup_dir)) return $this->error('Could not create backup directory. Check uploads directory permissions.',500);
        $this->protect_backup_directory();
        $backup_name = gmdate('Ymd-His') . '-' . wp_generate_password(6, false, false) . '-' . sanitize_file_name(basename($file)) . '.bak';
        if (!copy($file, trailingslashit($this->backup_dir) . $backup_name)) return $this->error('Backup failed. The original file was not changed.',500);
        $written = file_put_contents($file, $content, LOCK_EX);
        if ($written === false) return $this->error('Could not write file. A backup was retained.',500);
        return rest_ensure_response(array('saved'=>true,'bytes'=>$written,'backup'=>$backup_name,'modified'=>gmdate('c')));
    }
    private function protect_backup_directory() {
        $index = trailingslashit($this->backup_dir) . 'index.php';
        if (!file_exists($index)) { @file_put_contents($index, "<?php\n// Silence is golden.\n"); }
        $htaccess = trailingslashit($this->backup_dir) . '.htaccess';
        if (!file_exists($htaccess)) { @file_put_contents($htaccess, "Deny from all\n"); }
    }
    public function create_file($request) {
        $relative = (string) $request->get_param('path'); $type = sanitize_key($request->get_param('type'));
        if (!in_array($type, array('file','directory'), true)) return $this->error('Choose file or directory.');
        $target = $this->resolve($relative, false); if (is_wp_error($target)) return $target;
        if (file_exists($target) || is_link($target)) return $this->error('An item with that name already exists.');
        if ($type === 'directory') { if (!wp_mkdir_p($target)) return $this->error('Could not create directory.',500); }
        else { if (!$this->allowed_extension_for_new($target)) return $this->error('This file extension is not supported.',403); if (!$this->fs()->is_writable(dirname($target)) || file_put_contents($target, '', LOCK_EX) === false) return $this->error('Could not create file.',500); }
        return rest_ensure_response(array('created'=>true,'path'=>$relative));
    }
    private function allowed_extension_for_new($path) { return in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), $this->extensions, true); }
    public function delete_file($request) {
        $relative = (string) $request->get_param('path'); $target = $this->resolve($relative, true); if (is_wp_error($target)) return $target;
        if ($target === $this->root || !$this->fs()->is_writable($target)) return $this->error('This item cannot be deleted.',403);
        if (is_dir($target)) { $ok = $this->remove_directory_tree($target); }
        else {
            if (!$this->allowed_file($target)) return $this->error('This file type cannot be deleted.',403);
            wp_delete_file($target);
            $ok = !file_exists($target);
        }
        if (!$ok) return $this->error('Delete operation failed.',500);
        return rest_ensure_response(array('deleted'=>true,'path'=>$relative));
    }
    /**
     * Validate the complete directory tree before deleting anything.
     * This prevents a protected/unsupported item deep in a folder from
     * causing an avoidable partial deletion.
     */
    private function validate_directory_tree($dir) {
        if (!is_dir($dir) || is_link($dir) || !is_readable($dir) || !$this->fs()->is_writable($dir)) {
            return false;
        }

        $items = scandir($dir);
        if ($items === false) {
            return false;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }

            if (in_array(strtolower($item), $this->blocked, true) || $item === '.git') {
                return false;
            }

            $path = $dir . DIRECTORY_SEPARATOR . $item;

            // Never follow symlinks or delete special filesystem entries.
            if (is_link($path)) {
                return false;
            }

            if (is_dir($path)) {
                if (!$this->validate_directory_tree($path)) {
                    return false;
                }
            } elseif (is_file($path)) {
                if (!$this->allowed_file($path) || !$this->fs()->is_writable($path)) {
                    return false;
                }
            } else {
                return false;
            }
        }

        return true;
    }

    private function remove_directory_tree($dir) {
        if (!$this->validate_directory_tree($dir)) {
            return false;
        }

        return $this->delete_validated_directory_tree($dir);
    }

    /**
     * Delete a tree that has already passed validate_directory_tree().
     */
    private function delete_validated_directory_tree($dir) {
        $items = scandir($dir);
        if ($items === false) {
            return false;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }

            $path = $dir . DIRECTORY_SEPARATOR . $item;

            if (is_dir($path) && !is_link($path)) {
                if (!$this->delete_validated_directory_tree($path)) {
                    return false;
                }
            } else {
                wp_delete_file($path);
                if (file_exists($path) || is_link($path)) {
                    return false;
                }
            }
        }

        return $this->fs()->rmdir($dir, false);
    }
    public function move_item($request) {
        $source_rel = (string) $request->get_param('source');
        $destination_rel = (string) $request->get_param('destination');
        $source = $this->resolve($source_rel, true); if (is_wp_error($source)) return $source;
        $destination = $this->resolve($destination_rel, true); if (is_wp_error($destination)) return $destination;
        if ($source === $this->root || !$this->fs()->is_writable($source) || !is_dir($destination) || !$this->fs()->is_writable($destination)) return $this->error('This item cannot be moved.',403);
        if (is_dir($source) && ($destination === $source || strpos($destination, trailingslashit($source)) === 0)) return $this->error('A folder cannot be moved into itself or one of its subfolders.');
        if (is_file($source) && !$this->allowed_file($source)) return $this->error('This file type cannot be moved.',403);
        $target = trailingslashit($destination) . basename($source);
        if (file_exists($target) || is_link($target)) return $this->error('An item with that name already exists in the destination.',409);
        if (!$this->fs()->move($source, $target, false)) return $this->error('Move failed. Check folder permissions.',500);
        return rest_ensure_response(array('moved'=>true,'path'=>ltrim(str_replace($this->root, '', $target), '/')));
    }

    public function copy_item($request) {
        $source_rel = (string) $request->get_param('source');
        $destination_rel = (string) $request->get_param('destination');
        $source = $this->resolve($source_rel, true); if (is_wp_error($source)) return $source;
        $destination = $this->resolve($destination_rel, true); if (is_wp_error($destination)) return $destination;
        if ($source === $this->root || !is_readable($source) || !is_dir($destination) || !$this->fs()->is_writable($destination)) return $this->error('This item cannot be copied.',403);
        if (is_file($source) && !$this->allowed_file($source)) return $this->error('This file type cannot be copied.',403);
        if (is_dir($source) && ($destination === $source || strpos($destination, trailingslashit($source)) === 0)) return $this->error('A folder cannot be copied into itself or one of its subfolders.');
        $target = trailingslashit($destination) . basename($source);
        if (file_exists($target) || is_link($target)) return $this->error('An item with that name already exists in the destination.',409);
        if (is_file($source)) {
            if (!copy($source, $target)) return $this->error('Copy failed. Check folder permissions.',500);
        } elseif (!$this->copy_directory_tree($source, $target)) {
            if (is_dir($target)) $this->remove_directory_tree($target);
            return $this->error('Folder copy failed. Unsupported or protected content may exist inside it.',500);
        }
        return rest_ensure_response(array('copied'=>true,'path'=>ltrim(str_replace($this->root, '', $target), '/')));
    }
    private function copy_directory_tree($source, $target) {
        if (!is_dir($source) || is_link($source) || !wp_mkdir_p($target)) return false;
        $items = scandir($source); if ($items === false) return false;
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') continue;
            if (in_array(strtolower($item), $this->blocked, true) || $item === '.git') return false;
            $from = $source . DIRECTORY_SEPARATOR . $item;
            $to = $target . DIRECTORY_SEPARATOR . $item;
            if (is_link($from)) return false;
            if (is_dir($from)) { if (!$this->copy_directory_tree($from, $to)) return false; }
            elseif ($this->allowed_file($from)) { if (!copy($from, $to)) return false; }
            else { return false; }
        }
        return true;
    }

    public function upload_files($request) {
        $files = $request->get_file_params();
        if (empty($files['files']) || !isset($files['files']['name']) || !is_array($files['files']['name'])) return $this->error('Choose at least one file to upload.');
        $destination_rel = (string) $request->get_param('destination');
        $destination_dir = $this->resolve($destination_rel, true); if (is_wp_error($destination_dir) || !is_dir($destination_dir)) return $this->error('Invalid upload destination.',403);
        $relative_paths = $request->get_param('relative_paths');
        if (!is_array($relative_paths)) $relative_paths = array();
        $uploaded = array();
        $count = count($files['files']['name']);
        if ($count > 500) return $this->error('A maximum of 500 files can be uploaded at once.',413);
        for ($i=0; $i<$count; $i++) {
            if ((int)$files['files']['error'][$i] !== UPLOAD_ERR_OK) return $this->error('An upload failed. Please check the file size and try again.');
            $original = (string)$files['files']['name'][$i];
            $relative = isset($relative_paths[$i]) ? (string)$relative_paths[$i] : $original;
            $relative = str_replace('\\','/',$relative);
            $parts = explode('/', trim($relative,'/'));
            $safe = array();
            foreach ($parts as $part) {
                $part = sanitize_file_name($part);
                if ($part === '' || $part === '.' || $part === '..') return $this->error('Invalid upload path.');
                $safe[] = $part;
            }
            $filename = array_pop($safe);
            if (in_array(strtolower($filename), $this->blocked, true) || !$this->allowed_extension_for_new($this->root . '/' . $filename)) return $this->error('This file type cannot be uploaded: ' . $filename,403);
            $dir = $destination_dir;
            foreach ($safe as $folder) {
                if (in_array(strtolower($folder), $this->blocked, true) || $folder === '.git') return $this->error('This folder cannot be uploaded.',403);
                $dir .= '/' . $folder;
                if (!is_dir($dir) && !wp_mkdir_p($dir)) return $this->error('Could not create upload folder.',500);
                $resolved_dir = $this->resolve(ltrim(str_replace($this->root, '', $dir), '/'), true);
                if (is_wp_error($resolved_dir) || !is_dir($resolved_dir)) return $this->error('Invalid upload destination.',403);
            }
            $target = $dir . '/' . $filename;
            if (file_exists($target) || is_link($target)) return $this->error('A file already exists: ' . implode('/', array_merge($safe,array($filename))));
            if (!$this->fs()->is_writable($dir) || !is_uploaded_file($files['files']['tmp_name'][$i]) || !$this->fs()->move($tmp, $target, false)($files['files']['tmp_name'][$i], $target)) return $this->error('Could not save uploaded file.',500);
            $uploaded[] = implode('/', array_merge($safe,array($filename)));
        }
        return rest_ensure_response(array('uploaded'=>count($uploaded),'files'=>$uploaded));
    }
    public function search_files($request) {
        $query = trim(sanitize_text_field((string)$request->get_param('q')));
        if ($query === '' || strlen($query) < 2) return rest_ensure_response(array('results'=>array()));
        if (strlen($query) > 120) return $this->error('Search query is too long.');
        $results = array(); $needle = strtolower($query); $visited = 0;
        try {
            $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($this->root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
            foreach ($iterator as $entry) {
                if (++$visited > 20000 || count($results) >= 300) break;
                $name = $entry->getFilename();
                if ($entry->isLink()) { if ($entry->isDir()) $iterator->next(); continue; }
                if (in_array(strtolower($name), $this->blocked, true) || $name === '.git') { if ($entry->isDir()) $iterator->next(); continue; }
                if (!$entry->isFile() || !$this->allowed_file($entry->getPathname())) continue;
                if (strpos(strtolower($name), $needle) !== false) {
                    $relative = ltrim(str_replace($this->root, '', $entry->getPathname()), DIRECTORY_SEPARATOR);
                    $results[] = array('path'=>str_replace(DIRECTORY_SEPARATOR,'/',$relative),'name'=>$name);
                }
            }
        } catch (Exception $e) { return $this->error('Search could not be completed.',500); }
        return rest_ensure_response(array('results'=>$results,'limited'=>count($results)>=300));
    }

    private function empty_directory($dir) { $items = scandir($dir); return $items === array('.', '..'); }
}
