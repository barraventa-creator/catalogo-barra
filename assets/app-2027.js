'use strict';
(function(){
  const D = window.APP_DATA;
  if (!D) { console.error('Falta data.js con window.APP_DATA'); return; }
  const { productos, catIcons, ORDEN_CATEGORIAS, DISTRITOS, WA_NUMBER } = D;

  // Indexación O(1) de productos para máximo rendimiento en filtrado y renderizado
  productos.forEach((p, idx) => { p._idx = idx; });
  const productosActivos = productos.filter(p => !p.borrador);

  // ── ELEMENTOS DEL DOM ──
  const $ = id => document.getElementById(id);
  const DOM = {
    grid: $('grid'),
    empty: $('empty'),
    countNum: $('countNum'),
    searchInput: $('searchInput'),
    searchClearBtn: $('searchClearBtn'),
    sortBtn: $('sortBtn'),
    sortLabel: $('sortLabel'),
    sortIcon: $('sortIcon'),
    btnGrid: $('btnGrid'),
    btnList: $('btnList'),
    btnLimpiar: $('btnLimpiar'),
    catBar: $('catBar'),
    logo: $('logo'),
    overlay: $('overlay'),
    closeBtn: $('modalCloseBtn'),
    mName: $('mName'),
    mPrice: $('mPrice'),
    mSpecs: $('mSpecs'),
    mRecs: $('mRecs'),
    mRecsGrid: $('mRecsGrid'),
    mWA: $('mWA'),
    mShare: $('mShare'),
    mImg: $('mImg'),
    imgArea: $('imgArea'),
    videoArea: $('videoArea'),
    tabImg: $('mediaTabImg'),
    tabVid: $('mediaTabVid'),
    toast: $('toast'),
    backToTop: $('backToTop'),
    totalProd: $('totalProd'),
    shipToggle: $('mShipToggle'),
    shipBody: $('mShipBody'),
    shipResult: $('shipResult'),
    shipDistrict: $('shipDistrict'),
    shipTabBtn1: $('shipTabBtn1'),
    shipTabBtn2: $('shipTabBtn2'),
    shipLima: $('shipPanelLima'),
    shipProv: $('shipPanelProvincia'),
    emptyClearBtn: $('emptyClearBtn'),
    waFloat: $('waFloat')
  };

  // ── CONSTANTES ──
  const WA_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  const VIDEO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.19a3.02 3.02 0 00-2.13-2.14C19.53 3.5 12 3.5 12 3.5s-7.53 0-9.37.55A3.02 3.02 0 00.5 6.19C0 8.04 0 12 0 12s0 3.96.5 5.81a3.02 3.02 0 002.13 2.14C4.47 20.5 12 20.5 12 20.5s7.53 0 9.37-.55a3.02 3.02 0 002.13-2.14C24 15.96 24 12 24 12s0-3.96-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z"/></svg>';

  // ── HELPERS (ESPACIO NO ROMPIBLE EN FORMATO DE PRECIO) ──
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
  function debounce(fn, ms=200){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a), ms); }; }
  function fmt(n){ return 'S/\u00a0' + n; }

  function isLiquidacion(p){
    return Boolean(p.liquidacion || (p.priceOld && p.priceOld > p.price));
  }
  function getAhorro(p){
    if (p.priceOld && p.priceOld > p.price) return p.priceOld - p.price;
    return 0;
  }

  // ── ESTADO ──
  let busqueda = '', categoriaActiva = 'Todos', sortDir = null, viewMode = 'grid';
  let currentTiktokId = null, currentProductName = '', currentProduct = null;
  let modalTrigger = null;

  // ── LAZY LOADING ──
  const imgObserver = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) {
        const img = e.target;
        const src = img.dataset.src;
        if (src) {
          img.src = src;
          img.removeAttribute('data-src');
          imgObserver.unobserve(img);
        }
      }
    }
  }, { rootMargin: '200px' });

  function observeImages(container){
    if (!container) return;
    container.querySelectorAll('img[data-src]').forEach(img => imgObserver.observe(img));
  }

  // ── TOAST ──
  let toastTimer;
  function showToast(msg){
    if (!DOM.toast) return;
    const span = DOM.toast.querySelector('span');
    if (span) span.textContent = msg || 'Enlace copiado al portapapeles';
    else DOM.toast.textContent = msg || 'Enlace copiado al portapapeles';
    DOM.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>DOM.toast.classList.remove('show'), 2800);
  }



  // ── ESTADO EN URL ──
  const CATEGORIAS_VALIDAS = ['Todos', 'Liquidacion', ...new Set(productosActivos.map(p=>p.cat))];
  function readURL(){
    const p = new URLSearchParams(location.search);
    busqueda = p.get('q') || '';
    const cat = p.get('cat');
    categoriaActiva = CATEGORIAS_VALIDAS.includes(cat) ? cat : 'Todos';
    sortDir = ['asc','desc'].includes(p.get('sort')) ? p.get('sort') : null;
    viewMode = p.get('view') === 'list' ? 'list' : 'grid';
  }
  function pushURL(){
    try {
      const p = new URLSearchParams();
      if (categoriaActiva !== 'Todos') p.set('cat', categoriaActiva);
      if (busqueda) p.set('q', busqueda);
      if (sortDir) p.set('sort', sortDir);
      if (viewMode !== 'grid') p.set('view', viewMode);
      const s = p.toString();
      history.replaceState({}, '', s ? '?' + s : location.pathname);
    } catch(e){}
  }

  window.addEventListener('popstate', ()=>{
    readURL();
    if (DOM.searchInput) DOM.searchInput.value = busqueda;
    updateClearBtn();
    updateCatBar();
    applySortUI();
    render(getFiltered());
  });

  // ── CATEGORÍAS ──
  function getOrdenadas(){
    const existentes = new Set(productosActivos.map(p=>p.cat));
    const ordenDefinido = Array.isArray(ORDEN_CATEGORIAS) ? ORDEN_CATEGORIAS : [];
    const pref = ordenDefinido.filter(c => c==='Todos' || c==='Liquidacion' || existentes.has(c));
    const faltantes = [...existentes].filter(c => !ordenDefinido.includes(c));
    return ['Todos', 'Liquidacion', ...pref.filter(c => c!=='Todos' && c!=='Liquidacion'), ...faltantes];
  }

  function buildCatBar(){
    if (!DOM.catBar) return;
    const cats = getOrdenadas();
    DOM.catBar.innerHTML = cats.map(c => {
      let extra = '';
      if (c === 'Todos') extra = ' tile-todos';
      else if (c === 'Monedero' || c === 'Accesorio') extra = ' tile-wide';
      const active = c === categoriaActiva ? ' active' : '';
      const icon = (catIcons && catIcons[c]) ? catIcons[c] : '📦';
      return `<button class="cat-tile${extra}${active}" role="tab" aria-selected="${c===categoriaActiva}" data-cat="${esc(c)}" type="button">
        <span class="cat-tile-icon" aria-hidden="true">${icon}</span>
        <span>${esc(c)}</span>
      </button>`;
    }).join('');
  }

  function updateCatBar(){
    if (!DOM.catBar) return;
    DOM.catBar.querySelectorAll('.cat-tile').forEach(t=>{
      const a = t.dataset.cat === categoriaActiva;
      t.classList.toggle('active', a);
      t.setAttribute('aria-selected', a);
    });
  }

  if (DOM.catBar) {
    DOM.catBar.addEventListener('click', e=>{
      const t = e.target.closest('.cat-tile');
      if (!t) return;
      categoriaActiva = t.dataset.cat;
      updateCatBar();
      render(getFiltered());
      pushURL();
      if (window.innerWidth <= 900) {
        document.querySelector('.filter-bar')?.scrollIntoView({behavior:'smooth', block:'start'});
      }
    });
  }

  // ── ORDENAMIENTO ──
  function applySortUI(){
    if (!DOM.sortBtn) return;
    DOM.sortBtn.classList.toggle('active', sortDir !== null);
    if (sortDir === 'asc'){
      if (DOM.sortIcon) DOM.sortIcon.innerHTML = '<path d="M12 19V5M5 12l7-7 7 7"/>';
      if (DOM.sortLabel) DOM.sortLabel.textContent = 'Menor precio';
    } else if (sortDir === 'desc'){
      if (DOM.sortIcon) DOM.sortIcon.innerHTML = '<path d="M12 5v14M5 12l7 7 7-7"/>';
      if (DOM.sortLabel) DOM.sortLabel.textContent = 'Mayor precio';
    } else {
      if (DOM.sortIcon) DOM.sortIcon.innerHTML = '<path d="M7 15l5 5 5-5M7 9l5-5 5 5"/>';
      if (DOM.sortLabel) DOM.sortLabel.textContent = 'Precio';
    }
  }

  if (DOM.sortBtn) {
    DOM.sortBtn.addEventListener('click', ()=>{
      sortDir = !sortDir ? 'asc' : sortDir === 'asc' ? 'desc' : null;
      applySortUI();
      render(getFiltered());
      pushURL();
    });
  }

  // ── VISTAS ──
  function setView(mode){
    viewMode = mode;
    if (DOM.btnGrid) {
      DOM.btnGrid.classList.toggle('active', mode==='grid');
      DOM.btnGrid.setAttribute('aria-checked', mode==='grid');
    }
    if (DOM.btnList) {
      DOM.btnList.classList.toggle('active', mode==='list');
      DOM.btnList.setAttribute('aria-checked', mode==='list');
    }
    render(getFiltered());
    pushURL();
  }

  if (DOM.btnGrid) DOM.btnGrid.addEventListener('click', ()=>setView('grid'));
  if (DOM.btnList) DOM.btnList.addEventListener('click', ()=>setView('list'));

  // ── FILTRO DE PRODUCTOS ──
  function getFiltered(){
    const q = busqueda.toLowerCase().trim();
    let list = productosActivos.filter(p=>{
      if (categoriaActiva === 'Liquidacion'){
        if (!isLiquidacion(p)) return false;
      } else if (categoriaActiva !== 'Todos' && p.cat !== categoriaActiva) {
        return false;
      }
      if (q) {
        const matchCode = p.code && p.code.toLowerCase().includes(q);
        const matchName = p.name && p.name.toLowerCase().includes(q);
        const matchCat  = p.cat && p.cat.toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchCat) return false;
      }
      return true;
    });

    if (sortDir === 'asc')  list = list.slice().sort((a,b)=>a.price - b.price);
    if (sortDir === 'desc') list = list.slice().sort((a,b)=>b.price - a.price);
    return list;
  }

  // ── RENDERIZADO ──
  function render(list){
    const infoEl = document.querySelector('.results-info');
    if (infoEl){
      if (categoriaActiva !== 'Todos' && busqueda) {
        infoEl.innerHTML = `Mostrando <b>${list.length}</b> en <b>${esc(categoriaActiva)}</b> para "${esc(busqueda)}"`;
      } else if (categoriaActiva !== 'Todos') {
        infoEl.innerHTML = `Categoría: <b>${esc(categoriaActiva)}</b> (<b>${list.length}</b>)`;
      } else if (busqueda) {
        infoEl.innerHTML = `Resultados para "${esc(busqueda)}": <b>${list.length}</b>`;
      } else {
        infoEl.innerHTML = `Mostrando <b>${list.length}</b> productos`;
      }
    }
    if (DOM.countNum) DOM.countNum.textContent = list.length;

    if (!list.length){
      if (DOM.grid) DOM.grid.innerHTML = '';
      if (DOM.empty) {
        DOM.empty.hidden = false;
        DOM.empty.style.display = 'block';
      }
      return;
    }
    if (DOM.empty) {
      DOM.empty.hidden = true;
      DOM.empty.style.display = 'none';
    }

    const getStockLabel = p => (p.stock && p.stock > 0) ? (p.stock === 1 ? '¡Última unidad!' : `Solo ${p.stock} disponibles`) : '';
    const parts = [];
    if (viewMode === 'list'){
      DOM.grid.className = 'grid list-mode';
      list.forEach(p=>{
        const pi = p._idx;
        const hasVid = p.tiktok ? `<div class="video-badge" style="position:static;margin-left:8px">${VIDEO_SVG}<span>Video</span></div>` : '';
        const stockText = getStockLabel(p);
        const stockListBadge = stockText ? `<span class="modal-stock-badge" style="margin-left:0;padding:2px 8px 2px 2px;"><span class="badge-stock-icon" style="width:18px;height:18px;font-size:.68rem;" aria-hidden="true">⚡</span><span class="badge-amount" style="font-size:.66rem;">${stockText}</span></span>` : '';
        const ahorro = getAhorro(p);
        const priceBlock = isLiquidacion(p)
          ? `<div class="card-price"><span class="price-old">${p.priceOld ? `<s>${fmt(p.priceOld)}</s>` : ''}</span><span class="price-discount">${fmt(p.price)}</span></div>` +
            (ahorro > 0 ? `<span class="modal-discount-badge" style="margin-left:0;padding:2px 8px 2px 2px;"><span class="badge-fire" style="width:18px;height:18px;font-size:.7rem;">🔥</span><span class="badge-amount" style="font-size:.68rem;">-S/\u00a0${ahorro}</span></span>` : '')
          : `<div class="card-price">${fmt(p.price)}</div>`;

        parts.push(
          `<div class="card list-card" tabindex="0" role="button" aria-label="${esc(p.name)} ${esc(p.code)}" data-idx="${pi}">
            <div class="card-img">
              <span class="card-emoji" aria-hidden="true">${p.emoji||'👜'}</span>
              <img data-src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy" onload="this.classList.add('loaded')" onerror="this.classList.add('error')">
            </div>
            <div class="card-body">
              <div>
                <div class="card-code">${esc(p.code)}</div>
                <div class="card-name">${esc(p.name)}</div>
                <div class="card-medidas">${esc(p.medidas)}</div>
              </div>
              <div class="list-info">${priceBlock}${stockListBadge}${hasVid}</div>
            </div>
          </div>`
        );
      });
    } else {
      DOM.grid.className = 'grid';
      list.forEach(p=>{
        const pi = p._idx;
        const hasVid = p.tiktok ? `<div class="video-badge">${VIDEO_SVG}<span>Video</span></div>` : '';
        const ahorro = getAhorro(p);
        const badge = isLiquidacion(p)
          ? `<div class="liq-badge-img"><span class="badge-fire" aria-hidden="true">🔥</span><span class="badge-amount">${ahorro > 0 ? `-S/\u00a0${ahorro}` : 'OFERTA'}</span></div>`
          : '';
        const stockText = getStockLabel(p);
        const stockBadge = stockText
          ? `<div class="stock-badge-img"><span class="badge-stock-icon" aria-hidden="true">⚡</span><span class="badge-amount">${stockText}</span></div>`
          : '';

        parts.push(
          `<div class="card" tabindex="0" role="button" aria-label="${esc(p.name)} ${esc(p.code)}" data-idx="${pi}">
            <div class="card-img skeleton">
              ${stockBadge}
              ${badge}
              <span class="card-emoji" aria-hidden="true">${p.emoji||'👜'}</span>
              <img data-src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy"
                onload="this.classList.add('loaded');this.parentElement.classList.remove('skeleton')"
                onerror="this.classList.add('error');this.parentElement.classList.remove('skeleton')">
              ${hasVid}
              <div class="card-hover-overlay"><div class="card-hover-label">${WA_SVG} Ver detalles</div></div>
            </div>
            <div class="card-body">
              <div class="card-code">${esc(p.code)}</div>
              <div class="card-name">${esc(p.name)}</div>
              <div class="card-footer">
                <div class="card-price">
                  ${p.priceOld && p.priceOld > p.price ? `<span class="price-old"><s>${fmt(p.priceOld)}</s></span>` : ''}
                  <span class="${isLiquidacion(p) ? 'price-discount' : ''}">${fmt(p.price)}</span>
                </div>
                <div class="card-medidas">${esc(p.medidas)}</div>
              </div>
            </div>
          </div>`
        );
      });
    }
    DOM.grid.innerHTML = parts.join('');
    observeImages(DOM.grid);
  }

  // ── DELEGACIÓN DE EVENTOS ──
  if (DOM.grid) {
    DOM.grid.addEventListener('click', e=>{
      const c = e.target.closest('.card');
      if (c && c.dataset.idx !== undefined) openModal(parseInt(c.dataset.idx, 10));
    });
    DOM.grid.addEventListener('keydown', e=>{
      if (e.key === 'Enter' || e.key === ' '){
        const c = e.target.closest('.card');
        if (c && c.dataset.idx !== undefined){
          e.preventDefault();
          openModal(parseInt(c.dataset.idx, 10));
        }
      }
    });
  }

  // ── LIMPIAR FILTROS ──
  function clearAll(){
    if (DOM.searchInput) DOM.searchInput.value = '';
    busqueda = '';
    sortDir = null;
    categoriaActiva = 'Todos';
    updateClearBtn();
    updateCatBar();
    applySortUI();
    render(getFiltered());
    pushURL();
  }

  if (DOM.btnLimpiar) DOM.btnLimpiar.addEventListener('click', clearAll);
  if (DOM.emptyClearBtn) DOM.emptyClearBtn.addEventListener('click', clearAll);

  // ── BÚSQUEDA ──
  function updateClearBtn(){
    if (!DOM.searchClearBtn || !DOM.searchInput) return;
    const hasText = Boolean(DOM.searchInput.value.trim());
    DOM.searchClearBtn.hidden = !hasText;
    DOM.searchClearBtn.style.display = hasText ? 'flex' : 'none';
  }

  const debouncedSearch = debounce(()=>{
    render(getFiltered());
    pushURL();
  }, 180);

  if (DOM.searchInput) {
    DOM.searchInput.addEventListener('input', function(){
      busqueda = this.value;
      updateClearBtn();
      debouncedSearch();
    });
  }

  if (DOM.searchClearBtn) {
    DOM.searchClearBtn.addEventListener('click', ()=>{
      if (DOM.searchInput) {
        DOM.searchInput.value = '';
        DOM.searchInput.focus();
      }
      busqueda = '';
      updateClearBtn();
      render(getFiltered());
      pushURL();
    });
  }

  // ── TIKTOK IFRAME CON CARGA DIFERIDA (LAZY) ──
  function loadVideoIframe(tiktokId, name){
    if (!tiktokId || !DOM.videoArea) return;
    const id = esc(tiktokId);
    DOM.videoArea.innerHTML =
      `<div style="width:100%;background:#0b0d12;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;">
        <iframe id="ttFrame" src="https://www.tiktok.com/player/v1/${id}?embed_from=oembed&autoplay=1&muted=1&music_info=0&description=0" style="width:100%;height:580px;max-width:100%;border:none;display:block;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="${esc(name)}"></iframe>
        <div style="padding:10px 14px;background:#10131b;width:100%;border-top:1px solid rgba(230,189,94,.45);text-align:center;display:flex;gap:16px;justify-content:center;align-items:center;flex-wrap:wrap">
          <button type="button" id="ttRetry" style="background:none;border:1px solid #666;color:#fff;font-family:inherit;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;padding:6px 12px;border-radius:4px;cursor:pointer;">↻ ¿No carga? Reintentar</button>
          <a href="https://www.tiktok.com/@cuerobarra/video/${id}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;color:#fff;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;">🎵 Ver directamente en TikTok ↗</a>
        </div>
      </div>`;
    const frame = DOM.videoArea.querySelector('#ttFrame');
    const retry = DOM.videoArea.querySelector('#ttRetry');
    if (!frame) return;
    const reload = () => {
      const s = frame.src;
      frame.src = 'about:blank';
      setTimeout(() => { if (frame.isConnected) frame.src = s; }, 200);
    };
    if (retry) retry.addEventListener('click', reload);
    // Reintento automático (hasta 2 veces) si el reproductor no carga
    let loaded = false, tries = 0;
    frame.addEventListener('load', () => { if (frame.src !== 'about:blank') loaded = true; });
    const check = () => {
      if (!frame.isConnected || loaded) return;
      if (tries++ < 2) { reload(); setTimeout(check, 7000); }
    };
    setTimeout(check, 7000);
  }

  function showTab(tab){
    if (!DOM.videoArea || !DOM.imgArea) return;
    const hasV = DOM.videoArea.dataset.hasVideo === 'true';
    const showImg = tab !== 'vid' || !hasV;
    DOM.imgArea.style.display = showImg ? '' : 'none';
    DOM.videoArea.style.display = showImg ? 'none' : 'flex';
    if (DOM.tabImg) DOM.tabImg.classList.toggle('active', showImg);
    if (DOM.tabVid) {
      DOM.tabVid.classList.toggle('active', !showImg);
      DOM.tabVid.style.opacity = hasV ? '1' : '0.4';
    }
    if (!showImg && hasV && currentTiktokId && !DOM.videoArea.querySelector('iframe')){
      loadVideoIframe(currentTiktokId, currentProductName);
    }
  }

  if (DOM.tabImg) DOM.tabImg.addEventListener('click', ()=>showTab('img'));
  if (DOM.tabVid) DOM.tabVid.addEventListener('click', ()=>showTab('vid'));

  // ── MODAL DE DETALLE ──
  function openModal(idx){
    if (!Number.isInteger(idx) || idx < 0 || idx >= productos.length) return;
    const p = productos[idx];
    if (!p || p.borrador) return;
    if (DOM.overlay && !DOM.overlay.classList.contains('open')) modalTrigger = document.activeElement;
    currentProduct = p;
    const isCare = /^AC0[1-4]$/.test(p.code);

    if (DOM.mName) DOM.mName.textContent = p.name;

    const ahorro = getAhorro(p);
    const stockBadgeModal = (p.stock && p.stock > 0)
      ? `<span class="modal-stock-badge"><span class="badge-stock-icon" aria-hidden="true">⚡</span><span class="badge-amount">${p.stock === 1 ? '¡Última unidad!' : `Solo ${p.stock} disponibles`}</span></span>`
      : '';
    if (DOM.mPrice) {
      DOM.mPrice.innerHTML = (isLiquidacion(p)
        ? `<div class="modal-price-old">Precio normal: <s>${p.priceOld ? fmt(p.priceOld) : ''}</s></div>
           <span class="modal-price-discount">${fmt(p.price)}</span>
           <span class="modal-discount-badge"><span class="badge-fire" aria-hidden="true">🔥</span><span class="badge-amount">${ahorro > 0 ? `-S/\u00a0${ahorro}` : 'LIQUIDACIÓN'}</span></span>`
        : `<span class="modal-price-val">${fmt(p.price)}</span>`) + stockBadgeModal;
    }

    if (DOM.mSpecs) {
      DOM.mSpecs.innerHTML =
        `<div class="spec"><div class="spec-l">Código</div><div class="spec-v">${esc(p.code)}</div></div>
         <div class="spec"><div class="spec-l">${isCare ? 'Contenido' : 'Medidas'}</div><div class="spec-v">${esc(p.medidas)}</div></div>
         ${isCare ? '' : `<div class="spec"><div class="spec-l">Material</div><div class="spec-v">Cuero genuino 100%</div></div>`}
         ${isCare ? '' : `<div class="spec"><div class="spec-l">Envíos</div><div class="spec-v">A todo el Perú</div></div>`}`;
    }

    // Recomendaciones
    if (DOM.mRecs && DOM.mRecsGrid) {
      const recs = productosActivos.filter(r => r.cat === p.cat && r.code !== p.code).sort(() => Math.random() - .5).slice(0, 3);
      if (recs.length){
        DOM.mRecsGrid.innerHTML = recs.map(r => {
          const ridx = r._idx;
          return `<div class="m-rec-card" data-rec="${ridx}" role="button" tabindex="0" aria-label="${esc(r.name)}">
            <div class="m-rec-img">
              <span style="font-size:1.4rem">${r.emoji || '👜'}</span>
              <img src="${esc(r.img)}" alt="${esc(r.name)}" loading="lazy" onload="this.classList.add('loaded')" onerror="this.style.display='none'">
            </div>
            <div class="m-rec-body">
              <div class="m-rec-code">${esc(r.code)}</div>
              <div class="m-rec-name">${esc(r.name)}</div>
              <div class="m-rec-price">${fmt(r.price)}</div>
            </div>
          </div>`;
        }).join('');
        DOM.mRecs.style.display = '';

        DOM.mRecsGrid.querySelectorAll('.m-rec-card').forEach(el => {
          el.addEventListener('click', () => openModal(parseInt(el.dataset.rec, 10)));
          el.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' '){
              e.preventDefault();
              openModal(parseInt(el.dataset.rec, 10));
            }
          });
        });
      } else {
        DOM.mRecs.style.display = 'none';
      }
    }

    // Imagen principal
    if (DOM.mImg) {
      DOM.mImg.classList.remove('loaded');
      DOM.mImg.style.display = '';
      DOM.mImg.alt = `${p.name} ${p.code}`;
      DOM.mImg.onload = () => DOM.mImg.classList.add('loaded');
      DOM.mImg.onerror = () => { DOM.mImg.style.display = 'none'; };
      DOM.mImg.src = p.img;
    }

    // TikTok
    currentTiktokId = p.tiktok || null;
    currentProductName = p.name || '';
    if (DOM.videoArea) {
      DOM.videoArea.innerHTML = '';
      if (p.tiktok){
        DOM.videoArea.dataset.hasVideo = 'true';
      } else {
        DOM.videoArea.dataset.hasVideo = 'false';
        DOM.videoArea.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:40px 24px;text-align:center;color:rgba(255,255,255,.3)">
          <div style="font-size:2.5rem;opacity:.2">♪</div>
          <p style="font-size:.78rem;line-height:1.6">Video próximamente</p>
          <a href="https://www.tiktok.com/@cuerobarra" target="_blank" rel="noopener noreferrer" style="font-size:.65rem;color:#fff;text-decoration:none;letter-spacing:.1em">@cuerobarra</a>
        </div>`;
      }
    }

    resetShipUI();
    showTab('img');

    // Botón WhatsApp
    if (DOM.mWA) {
      DOM.mWA.onclick = () => {
        showToast('Abriendo WhatsApp…');
        const sel = DOM.shipDistrict ? DOM.shipDistrict.value : '';
        let distTxt = '';
        if (sel){
          const parts = sel.split('|');
          if (parts.length >= 2) distTxt = `📍 Envío para: ${parts[1]}\n`;
        }
        const distLine = distTxt ? `${distTxt}\n` : '';
        const msg = encodeURIComponent(
          `Hola Barra! 👋 Vi su catálogo y me interesa:\n\n📦 *${p.name}* (${p.code})\n💰 Precio: ${fmt(p.price)}\n${distLine}¿Tienen stock disponible? Quisiera hacer mi pedido.`
        );
        window.open(`https://wa.me/${WA_NUMBER}?text=${msg}`, '_blank', 'noopener,noreferrer');
      };
    }

    // Botón Compartir
    if (DOM.mShare) {
      DOM.mShare.onclick = async () => {
        const url = `${location.origin}${location.pathname}?p=${encodeURIComponent(p.code)}`;
        const shareData = {
          title: `${p.name} — Barra Arte & Estilo`,
          text: `Mira esta ${p.name} de cuero genuino hecho en Perú: ${fmt(p.price)}`,
          url: url
        };
        try {
          if (navigator.share) {
            await navigator.share(shareData);
            return;
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            showToast('¡Enlace copiado al portapapeles!');
            return;
          }
        } catch(e){}
        try {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          showToast('¡Enlace copiado al portapapeles!');
        } catch(e){}
      };
    }

    if (DOM.overlay) {
      DOM.overlay.classList.add('open');
      DOM.overlay.scrollTop = 0;
    }
    document.body.classList.add('modal-open');
    const modalEl = document.querySelector('.modal'); if (modalEl) modalEl.scrollTop = 0;
    const info = document.querySelector('.modal-info'); if (info) info.scrollTop = 0;
    if (DOM.closeBtn) DOM.closeBtn.focus();
  }

  function closeModal(){
    if (!DOM.overlay || !DOM.overlay.classList.contains('open')) return;
    DOM.overlay.classList.remove('open');
    if (DOM.videoArea) {
      DOM.videoArea.innerHTML = '';
      DOM.videoArea.dataset.hasVideo = 'false';
    }
    currentTiktokId = null;
    currentProductName = '';
    currentProduct = null;
    if (DOM.mImg) DOM.mImg.src = '';
    resetShipUI();
    document.body.classList.remove('modal-open');
    if (modalTrigger && modalTrigger.isConnected) modalTrigger.focus();
    modalTrigger = null;
  }

  if (DOM.closeBtn) DOM.closeBtn.addEventListener('click', closeModal);
  if (DOM.overlay) DOM.overlay.addEventListener('click', e => { if (e.target === DOM.overlay) closeModal(); });

  document.addEventListener('keydown', e => {
    if (!DOM.overlay || !DOM.overlay.classList.contains('open')) return;
    if (e.key === 'Escape'){ e.preventDefault(); closeModal(); return; }
    if (e.key !== 'Tab') return;
    const items = [...DOM.overlay.querySelectorAll('button, a[href], input, select, textarea, iframe, [tabindex="0"]')]
      .filter(el => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    const first = items[0], last = items[items.length - 1];
    if (!first) return;
    if (!DOM.overlay.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  });

  // ── CALCULADORA DE ENVÍOS ──
  function populateDistricts(){
    if (!DOM.shipDistrict) return;
    DOM.shipDistrict.innerHTML = '';
    const optDefault = document.createElement('option');
    optDefault.value = '';
    optDefault.textContent = '— Selecciona tu distrito —';
    DOM.shipDistrict.appendChild(optDefault);

    const distList = Array.isArray(DISTRITOS) ? DISTRITOS : [];
    const zonas = {};
    distList.forEach(d => { (zonas[d.zona] = zonas[d.zona] || []).push(d); });
    const labels = {
      centro: 'Zona Centro — S/ 10.00',
      norte: 'Zona Norte — S/ 10.00',
      este: 'Zona Este — S/ 10.00',
      oeste: 'Zona Oeste / Callao — S/ 10.00',
      sur: 'Zona Sur — S/ 10.00',
      especial: 'Distritos con Tarifa Especial'
    };

    Object.keys(zonas).forEach(z => {
      const og = document.createElement('optgroup');
      og.label = labels[z] || z;
      zonas[z].forEach(d => {
        const o = document.createElement('option');
        o.value = `${z}|${d.nombre}|${d.costo}`;
        o.textContent = `${d.nombre} — S/ ${d.costo}.00`;
        og.appendChild(o);
      });
      DOM.shipDistrict.appendChild(og);
    });
  }

  function resetShipUI(){
    if (DOM.shipToggle) DOM.shipToggle.setAttribute('aria-expanded', 'false');
    if (DOM.shipBody) DOM.shipBody.classList.remove('open');
    if (DOM.shipResult) {
      DOM.shipResult.hidden = true;
      DOM.shipResult.style.display = 'none';
      DOM.shipResult.innerHTML = '';
    }
    if (DOM.shipDistrict) DOM.shipDistrict.value = '';
    if (DOM.shipTabBtn1) DOM.shipTabBtn1.classList.add('active');
    if (DOM.shipTabBtn2) DOM.shipTabBtn2.classList.remove('active');
    if (DOM.shipLima) {
      DOM.shipLima.hidden = false;
      DOM.shipLima.style.display = '';
    }
    if (DOM.shipProv) {
      DOM.shipProv.hidden = true;
      DOM.shipProv.style.display = 'none';
    }
  }

  function switchShipTab(tab){
    const toLima = tab === 'lima';
    if (DOM.shipTabBtn1) DOM.shipTabBtn1.classList.toggle('active', toLima);
    if (DOM.shipTabBtn2) DOM.shipTabBtn2.classList.toggle('active', !toLima);
    if (DOM.shipLima) {
      DOM.shipLima.hidden = !toLima;
      DOM.shipLima.style.display = toLima ? '' : 'none';
    }
    if (DOM.shipProv) {
      DOM.shipProv.hidden = toLima;
      DOM.shipProv.style.display = toLima ? 'none' : '';
    }
  }

  if (DOM.shipToggle) {
    DOM.shipToggle.addEventListener('click', ()=>{
      const open = DOM.shipToggle.getAttribute('aria-expanded') === 'true';
      DOM.shipToggle.setAttribute('aria-expanded', String(!open));
      if (DOM.shipBody) DOM.shipBody.classList.toggle('open', !open);
    });
  }

  if (DOM.shipTabBtn1) DOM.shipTabBtn1.addEventListener('click', ()=>switchShipTab('lima'));
  if (DOM.shipTabBtn2) DOM.shipTabBtn2.addEventListener('click', ()=>switchShipTab('provincia'));

  if (DOM.shipDistrict) {
    DOM.shipDistrict.addEventListener('change', ()=>{
      const val = DOM.shipDistrict.value;
      if (!val || !DOM.shipResult){
        if (DOM.shipResult) {
          DOM.shipResult.hidden = true;
          DOM.shipResult.style.display = 'none';
        }
        return;
      }
      const [, nombre, costoStr] = val.split('|');
      const costo = parseInt(costoStr, 10) || 10;
      const price = currentProduct ? currentProduct.price : 100;
      const adelanto = price >= 20 ? 20 : price;
      const saldoProducto = price - adelanto;
      const contraEntrega = saldoProducto + costo;
      const total = price + costo;

      DOM.shipResult.innerHTML = `<div class="ship-result-minimal">
        <div class="ship-result-line"><span>🚚 Costo de envío (${esc(nombre)}):</span><strong>S/ ${costo}.00</strong></div>
        <div class="ship-result-line"><span>📦 Total pedido (producto + envío):</span><strong>S/ ${total}.00</strong></div>
        <div class="ship-result-line ship-result-total"><span>💵 Saldo a pagar al recibir:</span><strong class="total-amount">S/ ${contraEntrega}.00</strong></div>
      </div>`;
      DOM.shipResult.hidden = false;
      DOM.shipResult.style.display = '';
    });
  }

  // ── SCROLL TO TOP ──
  let raf = null;
  window.addEventListener('scroll', ()=>{
    if (raf) return;
    raf = requestAnimationFrame(()=>{
      if (DOM.backToTop) DOM.backToTop.classList.toggle('visible', window.scrollY > 600);
      raf = null;
    });
  }, { passive: true });

  if (DOM.backToTop) {
    DOM.backToTop.addEventListener('click', ()=> window.scrollTo({top: 0, behavior: 'smooth'}));
  }

  // ── LOGO INICIO ──
  if (DOM.logo) {
    DOM.logo.addEventListener('click', e => {
      e.preventDefault();
      if (categoriaActiva !== 'Todos'){
        categoriaActiva = 'Todos';
        updateCatBar();
        render(getFiltered());
        pushURL();
      }
      window.scrollTo({top: 0, behavior: 'smooth'});
    });
  }

  // ── BOTÓN FLOTANTE WHATSAPP ──
  if (DOM.waFloat) {
    DOM.waFloat.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Hola Barra! 👋 Vi su catálogo y quisiera ver los modelos disponibles hoy. ¿Me pueden mostrar los más vendidos?')}`;
  }

  // ── INICIALIZACIÓN ──
  populateDistricts();
  if (DOM.totalProd) DOM.totalProd.textContent = productosActivos.length;
  readURL();
  if (DOM.searchInput && busqueda) DOM.searchInput.value = busqueda;
  updateClearBtn();
  applySortUI();
  buildCatBar();
  if (viewMode === 'list') {
    if (DOM.btnGrid) DOM.btnGrid.classList.remove('active');
    if (DOM.btnList) DOM.btnList.classList.add('active');
  }
  render(getFiltered());

  const pParam = new URLSearchParams(location.search).get('p');
  if (pParam){
    const idx = productos.findIndex(x => !x.borrador && x.code && x.code.toLowerCase() === pParam.toLowerCase());
    if (idx >= 0) setTimeout(()=>openModal(idx), 250);
  }


  // ── POPUP PROMOCIONAL ENVOLTURA GRATIS ──
  const promoOverlay = $('promoOverlay');
  const promoCloseBtn = $('promoCloseBtn');
  const promoExploreBtn = $('promoExploreBtn');
  const promoTermsExploreBtn = $('promoTermsExploreBtn');
  const promoTermsBtn = $('promoTermsBtn');
  const promoBackBtn = $('promoBackBtn');
  const promoMainView = $('promoMainView');
  const promoTermsView = $('promoTermsView');
  const promoOpenBtn = $('promoOpenBtn');
  const PROMO_STORAGE_KEY = 'cb_promo_envoltura_2027';
  let promoTrigger = null;

  function showPromoTerms(show){
    if (!promoMainView || !promoTermsView) return;
    promoMainView.hidden = Boolean(show);
    promoTermsView.hidden = !Boolean(show);
  }

  const promoMobileMQ = window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
  function applyPromoMedia(){
    const m = window.PROMO_MEDIA;
    if (!m) return;
    const gi = $('promoGiftImg');
    
    const useMobile = Boolean(promoMobileMQ && promoMobileMQ.matches && m.giftMobile);
    const giftSrc = useMobile ? m.giftMobile : m.gift;
    if (gi && giftSrc && gi.getAttribute('src') !== giftSrc) gi.src = giftSrc;
    
  }
  if (promoMobileMQ && promoMobileMQ.addEventListener) promoMobileMQ.addEventListener('change', applyPromoMedia);
  applyPromoMedia();

  function openPromoModal(){
    applyPromoMedia();
    if (!promoOverlay) return;
    promoTrigger = document.activeElement;
    showPromoTerms(false);
    promoOverlay.classList.add('open');
    document.body.classList.add('promo-open');
    const pm = $('promoModal');
    if (pm) pm.focus();
  }

  function closePromoModal(){
    if (!promoOverlay || !promoOverlay.classList.contains('open')) return;
    promoOverlay.classList.remove('open');
    document.body.classList.remove('promo-open');
    try { sessionStorage.setItem(PROMO_STORAGE_KEY, '1'); } catch(e){}
    if (promoTrigger && promoTrigger.isConnected) promoTrigger.focus();
    promoTrigger = null;
  }

  if (promoCloseBtn) promoCloseBtn.addEventListener('click', closePromoModal);
  if (promoExploreBtn) promoExploreBtn.addEventListener('click', closePromoModal);
  if (promoTermsExploreBtn) promoTermsExploreBtn.addEventListener('click', closePromoModal);
  if (promoTermsBtn) promoTermsBtn.addEventListener('click', () => showPromoTerms(true));
  if (promoBackBtn) promoBackBtn.addEventListener('click', () => showPromoTerms(false));
  if (promoOpenBtn) promoOpenBtn.addEventListener('click', openPromoModal);
  if (promoOverlay) {
    promoOverlay.addEventListener('click', e => { if (e.target === promoOverlay) closePromoModal(); });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && promoOverlay && promoOverlay.classList.contains('open')) {
      e.preventDefault();
      closePromoModal();
    }
  });

  let promoSeen = false;
  try { promoSeen = sessionStorage.getItem(PROMO_STORAGE_KEY) === '1'; } catch(e){}
  if (!pParam && !promoSeen) {
    setTimeout(openPromoModal, 280);
  }

})();
