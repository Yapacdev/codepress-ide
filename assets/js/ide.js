(() => {
  'use strict';
  const root = document.getElementById('codepress-ide-app');
  if (!root || !window.CodePressConfig) return;
  const state = { tabs: [], active: null, selectedFolder: '', expanded: new Set(['']), tree: {}, editor: null, busy: false, theme: localStorage.getItem('codepress-theme') === 'light' ? 'light' : 'dark', searchMode: false, searchTimer: null, clipboardPath: null, errors: [], contextMenu: null };
  const api = async (endpoint, method = 'GET', data = null) => {
    const response = await fetch(CodePressConfig.api + endpoint, { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': CodePressConfig.nonce, ...(data ? {'Content-Type':'application/json'} : {}) }, body: data ? JSON.stringify(data) : undefined });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || `Request failed (${response.status})`);
    return result;
  };
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const icon = name => ({
    save:'<svg viewBox="0 0 24 24"><path d="M5 3h12l4 4v14H3V3h2Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/></svg>',
    refresh:'<svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></svg>',
    file:'<svg viewBox="0 0 24 24"><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Z"/><path d="M13 3v7h7M12 13v6m-3-3h6"/></svg>',
    folder:'<svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v11H3Z"/><path d="M12 10v6m-3-3h6"/></svg>',
    upload:'<svg viewBox="0 0 24 24"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></svg>',
    uploadFolder:'<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3Z"/><path d="M12 16V10m-3 3 3-3 3 3"/></svg>',
    settings:'<svg style="width: 1em;height: 1em;vertical-align: middle;fill: currentColor;overflow: hidden;" viewBox="0 0 1024 1024"><path d="M839.552 511.957333c0-37.717333-6.485333-73.941333-18.218667-107.648a32 32 0 0 1 14.208-38.272l16.725334-9.642666-35.413334-61.354667-16.768 9.728a32 32 0 0 1-40.192-6.826667 326.997333 326.997333 0 0 0-186.453333-107.648 32 32 0 0 1-26.026667-31.445333V139.52h-70.826666v19.328l-0.512 5.632a32 32 0 0 1-25.514667 25.813333 327.04 327.04 0 0 0-186.453333 107.648 32 32 0 0 1-40.234667 6.826667l-16.725333-9.728-35.413334 61.354667 16.682667 9.642666a32 32 0 0 1 14.208 38.229334 327.04 327.04 0 0 0-18.176 107.690666c0 37.76 6.4 74.026667 18.176 107.733334a32 32 0 0 1-14.208 38.229333l-16.725333 9.642667 35.413333 61.312 16.810667-9.685334 5.12-2.346666a32 32 0 0 1 35.114666 9.173333 326.954667 326.954667 0 0 0 186.410667 107.605333 32 32 0 0 1 26.026667 31.445334v19.456h70.826666v-19.456c0-15.36 10.965333-28.586667 26.026667-31.445334a326.912 326.912 0 0 0 186.410667-107.605333l4.053333-3.968a32 32 0 0 1 36.138667-2.858667l16.810666 9.728 35.413334-61.354666-16.725334-9.642667a32 32 0 0 1-14.208-38.272c11.733333-33.706667 18.218667-69.973333 18.218667-107.690667z m64 0c0 35.754667-4.949333 70.357333-13.952 103.253334l22.4 12.970666a32 32 0 0 1 11.690667 43.690667l-67.413334 116.736a32 32 0 0 1-43.690666 11.733333l-22.485334-13.013333a390.656 390.656 0 0 1-178.688 103.253333v25.898667a32 32 0 0 1-32 32h-134.826666a32 32 0 0 1-32-32v-25.941333a390.741333 390.741333 0 0 1-178.773334-103.210667l-22.4 13.013333a32 32 0 0 1-43.690666-11.733333l-67.413334-116.736a32 32 0 0 1 11.690667-43.690667l22.357333-12.970666a391.168 391.168 0 0 1 0-206.506667l-22.357333-12.885333a32 32 0 0 1-11.690667-43.690667l67.413334-116.736 1.792-2.773333a32 32 0 0 1 41.898666-8.96l22.4 12.928a390.912 390.912 0 0 1 178.773334-103.253334V107.52a32 32 0 0 1 32-32h134.826666a32 32 0 0 1 32 32v25.813333a390.826667 390.826667 0 0 1 178.730667 103.253334l22.442667-12.928 2.901333-1.493334a32 32 0 0 1 40.832 13.226667l67.413333 116.736a32 32 0 0 1-11.733333 43.690667l-22.4 12.885333c8.96 32.896 13.952 67.498667 13.952 103.253333zM614.826667 512a102.826667 102.826667 0 1 0-205.653334 0 102.826667 102.826667 0 0 0 205.653334 0z m64 0a166.826667 166.826667 0 1 1-333.653334 0 166.826667 166.826667 0 0 1 333.653334 0z"></path></svg>'
  })[name] || '';
  const languageMap = {php:'php',phtml:'php',inc:'php',js:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',css:'css',scss:'scss',less:'less',html:'html',htm:'html',json:'json',md:'markdown',xml:'xml',sql:'sql',sh:'shell',yml:'yaml',yaml:'yaml',svg:'xml'};
  function render() {
    if (state.editor) { state.editor.dispose(); state.editor = null; } if (state.markerListener) { state.markerListener.dispose(); state.markerListener = null; }
    const active = state.tabs.find(t => t.path === state.active);
    root.innerHTML = `
      <div class="yi-shell" data-theme="${state.theme}">
        <header class="yi-topbar"><a class="yi-exit" href="${esc(CodePressConfig.home)}">←</a><div class="yi-brand"><img class="yi-logo-img" src="${esc(CodePressConfig.icon)}" alt="CodePress" /><span>CodePress <b>IDE</b></span><i class="yi-version">v${esc(CodePressConfig.version)}</i></div>
          <div class="yi-top-center">${esc(CodePressConfig.siteName || 'WordPress')} <span class="yi-muted">/</span> <span class="yi-muted">Workspace</span></div>
          <div class="yi-top-actions"><button class="yi-icon-btn" data-action="save" title="Save (Ctrl+S)" aria-label="Save">${icon('save')}</button><button class="yi-icon-btn" data-action="refresh" title="Refresh files" aria-label="Reload files">${icon('refresh')}</button><button class="yi-icon-btn" data-action="settings" title="Editor settings" aria-label="Settings">${icon('settings')}</button><a class="yi-exit" href="${esc(CodePressConfig.home)}">← Exit workspace</a></div>
        </header>
        <div class="yi-main"><aside class="yi-activity"><button class="yi-activity-btn selected" title="Explorer">▤</button><button class="yi-activity-btn ${state.searchMode?'selected':''}" data-action="search" title="Search files">⌕</button><div class="yi-activity-spacer"></div><button class="yi-activity-btn" data-action="about" title="About">ⓘ</button></aside>
          <aside class="yi-sidebar"><div class="yi-side-heading"><span>${state.searchMode?'SEARCH':'EXPLORER'}</span><div>${state.searchMode?'<button data-action="explorer" title="Back to explorer">‹</button>':`<button data-action="new-file" title="New file" aria-label="New file">${icon('file')}</button><button data-action="new-folder" title="New folder" aria-label="New folder">${icon('folder')}</button><button data-action="upload-file" title="Upload files" aria-label="Upload files">${icon('upload')}</button><button data-action="upload-folder" title="Upload folder" aria-label="Upload folder">${icon('uploadFolder')}</button><button data-action="refresh" title="Refresh" aria-label="Reload explorer">${icon('refresh')}</button>`}</div></div>${state.searchMode?'<div class="yi-search-box"><input id="yi-search-input" type="search" placeholder="Search file names…" autocomplete="off" /></div>':'<div class="yi-workspace-label">⌄ &nbsp; WORKSPACE</div>'}<div id="yi-tree" class="yi-tree"><div class="yi-tree-loading">Loading files…</div></div><input id="yi-upload-files" type="file" multiple hidden /><input id="yi-upload-folder" type="file" webkitdirectory directory multiple hidden /></aside>
          <section class="yi-editor-area"><div class="yi-tabs" id="yi-tabs">${state.tabs.map(t=>`<button class="yi-tab ${t.path===state.active?'active':''}" data-open="${esc(t.path)}"><span class="yi-file-icon">${fileIcon(t.path)}</span>${esc(t.name)}${hasErrors(t.path)?'<span class="yi-error-count" title="Syntax errors detected">!</span>':''}${t.dirty?'<span class="yi-dirty">●</span>':'<span class="yi-tab-close" data-close="'+esc(t.path)+'">×</span>'}</button>`).join('')}</div>
            <div class="yi-breadcrumb">${active ? active.path.split('/').map(esc).join('  ›  ') : 'Welcome'}</div>
            <div id="yi-editor" class="yi-editor">${active ? '' : welcome()}</div>
            <div class="yi-panel"><div class="yi-panel-tabs"><span class="active">PROBLEMS</span><span>TERMINAL <em>Preview</em></span></div><div class="yi-panel-content" id="yi-problems"><span class="yi-green-dot"></span> No problems detected <span class="yi-muted">— Diagnostics update as you edit.</span></div></div>
          </section></div>
        <footer class="yi-status"><span>● CodePress</span><span>IDE</span><span class="yi-status-right">${active ? esc(languageMap[active.path.split('.').pop().toLowerCase()] || 'plaintext').toUpperCase()+' · UTF-8' : 'Ready'} &nbsp; | &nbsp; ${active ? 'Ln 1, Col 1' : 'No file open'}</span></footer>
        <div id="yi-toast" class="yi-toast" role="status"></div>
      </div>`;
    bind();
    renderTree();
    if (active && !state.editor) mountEditor(active);
    if (state.searchMode) bindSearch();
  }
  function fileIcon(path) { const ext=path.split('.').pop().toLowerCase(); return ({php:'◈',js:'◆',ts:'◆',css:'▧',scss:'▧',json:'{}',html:'◇',md:'M',sql:'▤'})[ext] || '•'; }
  function welcome() { return `<div class="yi-welcome"><div class="yi-welcome-mark">C</div><h1>Welcome to <span>CodePress</span></h1><p>Your development workspace.</p><div class="yi-welcome-actions"><button data-action="new-file">${icon('file')} &nbsp; New File</button><button data-action="refresh">${icon('refresh')} &nbsp; Refresh Explorer</button></div><div class="yi-shortcuts"><div><kbd>Ctrl</kbd> + <kbd>S</kbd><span>Save current file</span></div><div><kbd>Ctrl</kbd> + <kbd>W</kbd><span>Close active tab</span></div></div><small>Choose a file from the Explorer to get started.</small></div>`; }
  function bind() {
    root.querySelectorAll('[data-action]').forEach(el=>el.addEventListener('click',()=>action(el.dataset.action)));
    root.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',e=>{ if(e.target.dataset.close){closeTab(e.target.dataset.close);return;} openFile(el.dataset.open); }));
    root.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',e=>{e.stopPropagation();closeTab(el.dataset.close);}));
  }
  async function renderTree(refreshPath = null) {
    const host = root.querySelector('#yi-tree'); if (!host || state.searchMode) return;
    if (refreshPath !== null && refreshPath !== '') {
      const parts = refreshPath.split('/').filter(Boolean); let current = '';
      for (const part of parts) { current = current ? current + '/' + part : part; state.expanded.add(current); }
    }
    state.tree = {};
    try {
      const rootData = await api('tree?path='); state.tree[''] = rootData.items;
      const folders = Array.from(state.expanded).filter(path => path !== '').sort((a,b)=>a.split('/').length-b.split('/').length);
      for (const path of folders) {
        try { const data = await api('tree?path=' + encodeURIComponent(path)); state.tree[path] = data.items; }
        catch (error) { state.expanded.delete(path); }
      }
      host.innerHTML = treeHtml('', state.tree['']); attachTree(host);
    } catch (e) { host.innerHTML = `<div class="yi-tree-error">${esc(e.message)}</div>`; }
  }
  function treeHtml(parent, items) { return items.map(item=> item.type==='directory' ? `<div class="yi-tree-row directory ${state.selectedFolder===item.path?'selected':''}" draggable="true" data-item="${esc(item.path)}" data-dir="${esc(item.path)}"><span class="yi-chevron">${state.expanded.has(item.path)?'⌄':'›'}</span><span class="yi-folder-icon">${state.expanded.has(item.path)?'▾':'▸'}</span><span>${esc(item.name)}</span>${hasErrors(item.path)?'<span class="yi-error-count" title="Problems detected">!</span>':''}</div>${state.expanded.has(item.path)?`<div class="yi-tree-children" data-children="${esc(item.path)}">${(state.tree[item.path]||[]).length?treeHtml(item.path,state.tree[item.path]):'<div class="yi-tree-empty">Empty folder</div>'}</div>`:''}` : `<button class="yi-tree-row file ${state.active===item.path?'active':''}" draggable="true" data-item="${esc(item.path)}" data-file="${esc(item.path)}"><span class="yi-file-icon">${fileIcon(item.name)}</span><span>${esc(item.name)}</span>${hasErrors(item.path)?'<span class="yi-error-count" title="Problems detected">!</span>':''}</button>`).join(''); }
  function attachTree(host) {
    host.querySelectorAll('[data-dir]').forEach(el=>el.addEventListener('click',async()=>{const path=el.dataset.dir;state.selectedFolder=path;if(state.expanded.has(path)){state.expanded.delete(path);}else{state.expanded.add(path);if(!state.tree[path]){try{state.tree[path]=(await api('tree?path='+encodeURIComponent(path))).items;}catch(e){toast(e.message,true);state.expanded.delete(path);}}}host.innerHTML=treeHtml('',state.tree['']||[]);attachTree(host);}));
    host.querySelectorAll('[data-file]').forEach(el=>el.addEventListener('click',()=>openFile(el.dataset.file)));
    host.querySelectorAll('[data-item]').forEach(el=>{
      el.addEventListener('dragstart',e=>{e.dataTransfer.setData('application/x-codepress-path',el.dataset.item);e.dataTransfer.effectAllowed='move';});
      el.addEventListener('contextmenu',e=>{e.preventDefault();showContextMenu(e.clientX,e.clientY,el.dataset.item,el.dataset.dir!==undefined);});
    });
    host.querySelectorAll('[data-dir],#yi-tree').forEach(el=>{
      el.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')||e.dataTransfer.types.includes('application/x-codepress-path')){e.preventDefault();el.classList.add('yi-drop-target');}});
      el.addEventListener('dragleave',()=>el.classList.remove('yi-drop-target'));
      el.addEventListener('drop',async e=>{e.preventDefault();e.stopPropagation();el.classList.remove('yi-drop-target');const destination=el.dataset.dir||'';const moving=e.dataTransfer.getData('application/x-codepress-path');if(moving){try{await api('move','POST',{source:moving,destination});state.tree={};state.expanded.add(destination);renderTree();toast('Moved '+moving);}catch(err){toast(err.message,true);}return;}const files=Array.from(e.dataTransfer.files||[]);if(files.length)uploadFiles(files,destination);});
    });
  }
  async function openFile(path) {
    let tab=state.tabs.find(t=>t.path===path);
    if(!tab){try{const data=await api('file?path='+encodeURIComponent(path));tab={path,name:path.split('/').pop(),content:data.content,original:data.content,language:languageMap[data.language]||'plaintext',dirty:false};state.tabs.push(tab);}catch(e){toast(e.message,true);return;}}
    state.active=path;state.editor=null;render();
  }
  function mountEditor(tab) {
    const host=root.querySelector('#yi-editor'); if(!host)return;
    if(!window.require){host.innerHTML='<div class="yi-editor-error">Code editor unavailable. Check your connection and reload.</div>';return;}
    window.require.config({
      paths: {
        vs: `${String(CodePressConfig.monacoBase).replace(/\/$/, '')}`
      }
    });
    window.require(['vs/editor/editor.main'],()=>{
      if(!root.querySelector('#yi-editor') || state.active!==tab.path)return;
      state.editor=monaco.editor.create(host,{value:tab.content,language:tab.language,theme:state.theme==='light'?'vs':'vs-dark',automaticLayout:true,minimap:{enabled:true},fontSize:14,fontFamily:"'JetBrains Mono', Consolas, monospace",fontLigatures:true,scrollBeyondLastLine:false,wordWrap:'off',tabSize:2,renderWhitespace:'selection',smoothScrolling:true,bracketPairColorization:{enabled:true}});
      state.editor.onDidChangeModelContent(()=>{tab.content=state.editor.getValue();tab.dirty=tab.content!==tab.original;updateTabs();refreshDiagnostics();});
      state.editor.onDidChangeModel(()=>refreshDiagnostics());
      if (state.markerListener) state.markerListener.dispose();
      state.markerListener = monaco.editor.onDidChangeMarkers(()=>refreshDiagnostics());
      refreshDiagnostics();
      state.editor.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.KeyS,saveActive);
    },()=>{host.innerHTML='<div class="yi-editor-error">Unable to load the code editor. Check your network connection and reload.</div>';});
  }
  function hasErrors(path) { return state.errors.some(error => error.path === path && error.severity === 'error'); }
  function refreshDiagnostics() {
    const tab = state.tabs.find(t => t.path === state.active);
    if (!tab || !state.editor || !window.monaco) { renderProblems([]); return; }
    const model = state.editor.getModel();
    const markers = model ? monaco.editor.getModelMarkers({ resource: model.uri }) : [];
    state.errors = state.errors.filter(error => error.path !== tab.path).concat(markers.map(marker => ({path:tab.path,line:marker.startLineNumber,message:marker.message,severity:marker.severity===monaco.MarkerSeverity.Error?'error':'warning'})));
    renderProblems(markers);
    const tree = root.querySelector('#yi-tree'); if (tree && !state.searchMode) { tree.innerHTML = treeHtml('',state.tree['']||[]); attachTree(tree); }
    updateTabs();
  }
  function renderProblems(markers) {
    const panel = root.querySelector('#yi-problems'); if (!panel) return;
    const errors = (markers || []).filter(marker => marker.severity === monaco.MarkerSeverity.Error);
    const warnings = (markers || []).filter(marker => marker.severity === monaco.MarkerSeverity.Warning);
    if (!errors.length && !warnings.length) { panel.innerHTML='<span class="yi-green-dot"></span> No problems detected <span class="yi-muted">— Diagnostics update as you edit.</span>'; return; }
    panel.innerHTML = `<div class="yi-problem-summary">${errors.length} error(s), ${warnings.length} warning(s)</div>` + (markers||[]).slice(0,8).map(marker=>`<button class="yi-problem-row" data-problem-line="${marker.startLineNumber}"><span class="${marker.severity===monaco.MarkerSeverity.Error?'yi-problem-error':'yi-problem-warning'}">${marker.severity===monaco.MarkerSeverity.Error?'●':'▲'}</span><span>${esc(marker.message)}</span><small>Line ${marker.startLineNumber}</small></button>`).join('');
    panel.querySelectorAll('[data-problem-line]').forEach(button=>button.addEventListener('click',()=>{if(state.editor){state.editor.revealLineInCenter(Number(button.dataset.problemLine));state.editor.setPosition({lineNumber:Number(button.dataset.problemLine),column:1});state.editor.focus();}}));
  }
  function closeContextMenu() { if (state.contextMenu) { state.contextMenu.remove(); state.contextMenu=null; } }
  function showContextMenu(x,y,path,isDirectory) {
    closeContextMenu();
    const menu=document.createElement('div'); menu.className='yi-context-menu';
    const entries=[['open','Open'],['copy','Copy'],['paste','Paste'],['delete','Delete']];
    menu.innerHTML=entries.map(([action,label])=>`<button type="button" data-context-action="${action}" ${action==='paste'&&!state.clipboardPath?'disabled':''}>${label}</button>`).join('');
    root.appendChild(menu); state.contextMenu=menu;
    const rect=menu.getBoundingClientRect(); menu.style.left=Math.max(8,Math.min(x,window.innerWidth-rect.width-8))+'px'; menu.style.top=Math.max(8,Math.min(y,window.innerHeight-rect.height-8))+'px';
    menu.addEventListener('click',async event=>{const button=event.target.closest('[data-context-action]');if(!button||button.disabled)return;const action=button.dataset.contextAction;closeContextMenu();
      if(action==='open'){if(isDirectory){const row=root.querySelector(`[data-dir="${CSS.escape(path)}"]`);if(row)row.click();}else openFile(path);return;}
      if(action==='copy'){state.clipboardPath=path;toast('Copied '+path+' — choose Paste in a destination folder.');return;}
      if(action==='paste'){const destination=isDirectory?path:(path.includes('/')?path.slice(0,path.lastIndexOf('/')):'');try{const result=await api('copy','POST',{source:state.clipboardPath,destination});await renderTree(destination);toast('Pasted '+result.path);}catch(error){toast(error.message,true);}return;}
      if(action==='delete'){if(!confirm('Delete "'+path+'"? This cannot be undone.'))return;try{await api('delete','POST',{path});state.tabs=state.tabs.filter(t=>t.path!==path&&!t.path.startsWith(path+'/'));if(state.active===path||state.active?.startsWith(path+'/'))state.active=null;const parent=path.includes('/')?path.slice(0,path.lastIndexOf('/')):'';render();await renderTree(parent);toast('Deleted '+path);}catch(error){toast(error.message,true);}}
    });
    setTimeout(()=>document.addEventListener('pointerdown',function outside(ev){if(!menu.contains(ev.target)){closeContextMenu();document.removeEventListener('pointerdown',outside);}} ,{once:true}),0);
  }
  function updateTabs(){const host=root.querySelector('#yi-tabs');if(!host)return;host.innerHTML=state.tabs.map(t=>`<button class="yi-tab ${t.path===state.active?'active':''}" data-open="${esc(t.path)}"><span class="yi-file-icon">${fileIcon(t.path)}</span>${esc(t.name)}${hasErrors(t.path)?'<span class="yi-error-count" title="Syntax errors detected">!</span>':''}${t.dirty?'<span class="yi-dirty">●</span>':'<span class="yi-tab-close" data-close="'+esc(t.path)+'">×</span>'}</button>`).join('');host.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',e=>{if(e.target.dataset.close){closeTab(e.target.dataset.close);return;}openFile(el.dataset.open);}));host.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',e=>{e.stopPropagation();closeTab(el.dataset.close);}));}
  async function saveActive(){const tab=state.tabs.find(t=>t.path===state.active);if(!tab||!tab.dirty)return;if(state.busy)return;state.busy=true;try{const content=state.editor?state.editor.getValue():tab.content;const result=await api('file','PUT',{path:tab.path,content});tab.content=content;tab.original=content;tab.dirty=false;updateTabs();toast(`Saved. Backup: ${result.backup}`);}catch(e){toast(e.message,true);}finally{state.busy=false;}}
  function closeTab(path){const tab=state.tabs.find(t=>t.path===path);if(tab?.dirty&&!confirm(`${tab.name} has unsaved changes. Close without saving?`))return;state.tabs=state.tabs.filter(t=>t.path!==path);if(state.active===path){state.active=state.tabs.length?state.tabs[state.tabs.length-1].path:null;state.editor=null;}render();}
  function bindSearch(){const input=root.querySelector('#yi-search-input');if(!input)return;input.addEventListener('input',()=>{clearTimeout(state.searchTimer);const q=input.value.trim();const host=root.querySelector('#yi-tree');if(q.length<2){host.innerHTML='<div class="yi-tree-empty">Type at least 2 characters.</div>';return;}host.innerHTML='<div class="yi-tree-loading">Searching…</div>';state.searchTimer=setTimeout(async()=>{try{const data=await api('search?q='+encodeURIComponent(q));host.innerHTML=data.results.length?data.results.map(item=>`<button class="yi-search-result" data-result="${esc(item.path)}"><strong>${esc(item.name)}</strong><small>${esc(item.path)}</small></button>`).join(''):'<div class="yi-tree-empty">No matching files.</div>';host.querySelectorAll('[data-result]').forEach(el=>el.addEventListener('click',()=>openFile(el.dataset.result)));}catch(e){host.innerHTML=`<div class="yi-tree-error">${esc(e.message)}</div>`;}},250);});input.focus();}
  async function uploadSelected(input,destination=state.selectedFolder||''){const files=Array.from(input.files||[]);if(files.length)uploadFiles(files,destination);input.value='';}
  async function uploadFiles(files,destination='') {const form=new FormData();files.forEach(file=>form.append('files[]',file,file.name));const paths=files.map(file=>file.webkitRelativePath||file.name);paths.forEach(path=>form.append('relative_paths[]',path));form.append('destination',destination);try{const response=await fetch(CodePressConfig.api+'upload',{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':CodePressConfig.nonce},body:form});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.message||`Upload failed (${response.status})`);toast(`Uploaded ${result.uploaded} file(s).`);await renderTree(destination);}catch(e){toast(e.message,true);}}
  async function action(name){if(name==='save')return saveActive();if(name==='refresh'){return renderTree();}if(name==='explorer'){state.searchMode=false;render();return;}if(name==='search'){state.searchMode=true;render();return;}if(name==='upload-file'||name==='upload-folder'){const input=root.querySelector(name==='upload-file'?'#yi-upload-files':'#yi-upload-folder');if(input){const destination=state.selectedFolder||'';input.onchange=()=>uploadSelected(input,destination);input.click();}return;}if(name==='new-file'||name==='new-folder'){const nameInput=prompt(name==='new-file'?'New file name (include extension):':'New folder name:');if(!nameInput||!nameInput.trim())return;const parent=state.selectedFolder||'';const path=[parent,nameInput.trim()].filter(Boolean).join('/');try{await api('create','POST',{path,type:name==='new-file'?'file':'directory'});toast('Created '+path);const parent=path.includes('/')?path.slice(0,path.lastIndexOf('/')):'';await renderTree(parent);if(name==='new-file')openFile(path);}catch(e){toast(e.message,true);}return;}if(name==='about')toast('CodePress IDE 1.0.0');if(name==='settings'){showSettings();}}
  function showSettings(){const old=root.querySelector('.yi-settings-backdrop');if(old)old.remove();const layer=document.createElement('div');layer.className='yi-settings-backdrop';layer.innerHTML=`<section class="yi-settings-dialog" role="dialog" aria-modal="true" aria-label="CodePress settings"><header><strong>Settings</strong><button type="button" class="yi-settings-close" aria-label="Close">×</button></header><div class="yi-settings-body"><label>Appearance</label><p>Choose the editor color mode.</p><div class="yi-theme-choices"><button type="button" class="yi-theme-choice ${state.theme==='dark'?'selected':''}" data-theme-choice="dark"><span class="yi-theme-preview yi-preview-dark"><i></i><i></i><i></i></span><strong>Dark</strong><small>Low-light workspace</small></button><button type="button" class="yi-theme-choice ${state.theme==='light'?'selected':''}" data-theme-choice="light"><span class="yi-theme-preview yi-preview-light"><i></i><i></i><i></i></span><strong>Light</strong><small>Bright workspace</small></button></div></div></section>`;root.appendChild(layer);layer.querySelector('.yi-settings-close').onclick=()=>layer.remove();layer.addEventListener('click',e=>{if(e.target===layer)layer.remove();});layer.querySelectorAll('[data-theme-choice]').forEach(button=>button.onclick=()=>{state.theme=button.dataset.themeChoice;localStorage.setItem('codepress-theme',state.theme);layer.querySelectorAll('[data-theme-choice]').forEach(b=>b.classList.toggle('selected',b===button));const shell=root.querySelector('.yi-shell');if(shell)shell.dataset.theme=state.theme;if(state.editor)monaco.editor.setTheme(state.theme==='light'?'vs':'vs-dark');});}
  function toast(message,error=false){const el=root.querySelector('#yi-toast');if(!el)return;el.textContent=message;el.className='yi-toast show'+(error?' error':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='yi-toast',4200);}
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeContextMenu();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveActive();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='w'&&state.active){e.preventDefault();closeTab(state.active);}});
  render();
})();
