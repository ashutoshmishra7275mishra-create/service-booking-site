// Slotwise: shared validation and accessible DOM rendering.
// Reads window.SERVICES_RAW (from js/data.js, built from data/practice-data.csv).
(function () {
  var CURRENCY = '\u20b9'; // Documented assumption A2: practice-data.csv gives numeric prices without currency symbol.
  var FIELDS = ['service_id', 'name', 'duration_min', 'price', 'available_slot'];
  var ID_RE = /^SERVICE-\d{4}$/;
  var SLOT_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * Strict non-mutating validator.
   * Rows are accepted or rejected, never silently repaired or defaulted.
   */
  function validate(rows) {
    if (!Array.isArray(rows)) {
      return {
        good: [],
        bad: [{ line: 1, row: {}, errors: ['input dataset must be an array'] }],
      };
    }

    var good = [];
    var bad = [];
    var seen = {};

    rows.forEach(function (raw, i) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        bad.push({ line: i + 2, row: {}, errors: ['row must be an object with service fields'] });
        return;
      }

      var r = {};
      var e = [];

      FIELDS.forEach(function (k) {
        var val = raw[k];
        r[k] = val === null || val === undefined ? '' : String(val).trim();
        if (!r[k]) e.push(k + ' is empty');
      });

      if (r.service_id && !ID_RE.test(r.service_id)) {
        e.push('service_id must match SERVICE-0001');
      }
      if (r.service_id && seen[r.service_id]) {
        e.push('duplicate service_id (' + r.service_id + ')');
      }
      if (r.duration_min && !(/^\d+$/.test(r.duration_min) && Number(r.duration_min) >= 1 && Number(r.duration_min) <= 480)) {
        e.push('duration_min must be a whole number between 1 and 480');
      }
      if (r.price && !(/^\d+(\.\d{1,2})?$/.test(r.price) && Number(r.price) > 0)) {
        e.push('price must be a positive number > 0');
      }
      if (r.available_slot && !SLOT_RE.test(r.available_slot)) {
        e.push('available_slot must be 24-hour HH:MM');
      }

      if (e.length) {
        bad.push({ line: i + 2, row: r, errors: e });
      } else {
        seen[r.service_id] = true;
        good.push(r);
      }
    });

    return { good: good, bad: bad };
  }

  function money(v) {
    var n = parseFloat(v);
    return CURRENCY + (n === Math.floor(n) ? n.toLocaleString('en-IN') : n.toFixed(2));
  }

  function dur(m) {
    var mins = parseInt(m, 10);
    var h = Math.floor(mins / 60);
    var r = mins % 60;
    if (h === 0) return mins + ' min';
    if (r === 0) return h + ' h (' + mins + ' min)';
    return h + ' h ' + r + ' min (' + mins + ' min)';
  }

  function slots(list) {
    return list
      .map(function (s) { return s.available_slot; })
      .filter(function (t, i, a) { return a.indexOf(t) === i; })
      .sort();
  }

  function cardHtml(s, i) {
    var safeId = esc(s.service_id);
    var safeSlot = esc(s.available_slot);
    return (
      '<li class="card" data-slot="' + safeSlot + '" data-price="' + esc(s.price) +
      '" data-duration="' + esc(s.duration_min) + '" data-name="' + esc(s.name.toLowerCase()) +
      '" data-id="' + esc(s.service_id.toLowerCase()) + '" data-index="' + i + '">' +
      '<h3><a href="service.html?id=' + encodeURIComponent(s.service_id) + '">' +
      esc(s.name) + ' <span class="id">(' + safeId + ')</span></a></h3>' +
      '<dl class="meta">' +
      '<div><dt>Duration</dt><dd><time datetime="PT' + esc(s.duration_min) + 'M">' + dur(s.duration_min) + '</time></dd></div>' +
      '<div><dt>Price</dt><dd>' + money(s.price) + '</dd></div>' +
      '<div><dt>Available slot</dt><dd><time datetime="' + safeSlot + '">' + safeSlot + '</time></dd></div>' +
      '</dl></li>'
    );
  }

  function issuesHtml(v, total) {
    if (!v.bad.length) return '';
    return (
      '<details class="issues"><summary>' +
      v.bad.length + ' of ' + total + ' input rows failed validation and were not silently replaced' +
      '</summary><ul>' +
      v.bad
        .map(function (b) {
          return '<li>Row ' + b.line + ' (' + esc(b.row.service_id || 'no service_id') + '): ' + esc(b.errors.join('; ')) + '</li>';
        })
        .join('') +
      '</ul></details>'
    );
  }

  function renderHome(slotsRoot, quickRoot, rows) {
    var v = validate(rows);
    var g = v.good;
    if (!g.length) {
      slotsRoot.innerHTML = '<p class="empty-hero">No services are available yet.</p>';
      quickRoot.innerHTML = issuesHtml(v, Array.isArray(rows) ? rows.length : 0);
      return v;
    }

    slotsRoot.innerHTML =
      '<ul class="slots">' +
      slots(g)
        .map(function (t) {
          var inSlot = g.filter(function (s) { return s.available_slot === t; });
          var lo = Math.min.apply(null, inSlot.map(function (s) { return parseFloat(s.price); }));
          return (
            '<li><a class="slot" href="services.html?slot=' + encodeURIComponent(t) + '">' +
            '<span class="slot-time">' + esc(t) + '</span>' +
            '<span>' + inSlot.length + (inSlot.length === 1 ? ' service' : ' services') + '</span>' +
            '<span>from ' + money(lo) + '</span></a></li>'
          );
        })
        .join('') +
      '</ul>';

    var quick = g
      .map(function (s, i) { return { s: s, i: i }; })
      .sort(function (a, b) {
        return Number(a.s.duration_min) - Number(b.s.duration_min) || a.i - b.i;
      })
      .slice(0, 3);

    quickRoot.innerHTML =
      issuesHtml(v, rows.length) +
      '<h2>Shortest services</h2>' +
      '<ul class="grid">' +
      quick.map(function (q) { return cardHtml(q.s, q.i); }).join('') +
      '</ul>' +
      '<p><a href="services.html">Browse all ' + g.length + ' synthetic services</a></p>';

    return v;
  }

  function renderServices(root, rows, initialSlot) {
    var total = Array.isArray(rows) ? rows.length : 0;
    var v = validate(rows);
    var g = v.good;
    var slot = 'all';
    var query = '';
    var html = issuesHtml(v, total);

    if (!g.length) {
      root.innerHTML = html + '<p class="empty">No services are available yet. Check the validation details or try again later.</p>';
      return v;
    }

    var ts = slots(g);
    if (initialSlot && ts.indexOf(initialSlot) !== -1) {
      slot = initialSlot;
    }

    root.innerHTML =
      html +
      '<div class="tools" role="group" aria-label="Filter and sort services">' +
      '<div class="chips" role="group" aria-label="Filter by available slot">' +
      '<button type="button" class="chip" data-slot-filter="all">All slots</button>' +
      ts.map(function (t) {
        return '<button type="button" class="chip" data-slot-filter="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') +
      '</div>' +
      '<label class="search-wrap">Search <input type="search" class="js-search" placeholder="Name or SERVICE-0001" aria-label="Search by service name or ID"></label>' +
      '<label class="sort">Sort by <select class="js-sort">' +
      '<option value="index">Default order</option>' +
      '<option value="price-asc">Price, low to high</option>' +
      '<option value="price-desc">Price, high to low</option>' +
      '<option value="duration-asc">Duration, short to long</option>' +
      '<option value="duration-desc">Duration, long to short</option>' +
      '</select></label>' +
      '<button type="button" class="btn js-reset" hidden>Reset</button>' +
      '</div>' +
      '<p class="count" role="status"></p>' +
      '<ul class="grid">' + g.map(cardHtml).join('') + '</ul>' +
      '<p class="empty no-match" hidden>No services match the current filters. Try clearing your search or picking another slot.</p>';

    var list = root.querySelector('.grid');
    var items = [].slice.call(list.children);
    var chips = [].slice.call(root.querySelectorAll('[data-slot-filter]'));
    var searchInput = root.querySelector('.js-search');
    var sel = root.querySelector('.js-sort');
    var resetBtn = root.querySelector('.js-reset');
    var out = root.querySelector('.count');
    var none = root.querySelector('.no-match');

    function apply() {
      var shown = 0;
      var q = query.trim().toLowerCase();
      var mode = sel.value;

      items.forEach(function (li) {
        var slotOk = slot === 'all' || li.dataset.slot === slot;
        var textOk = !q || li.dataset.name.indexOf(q) !== -1 || li.dataset.id.indexOf(q) !== -1;
        var ok = slotOk && textOk;
        li.hidden = !ok;
        if (ok) shown++;
      });

      chips.forEach(function (c) {
        c.setAttribute('aria-pressed', String(c.dataset.slotFilter === slot));
      });

      items
        .slice()
        .sort(function (a, b) {
          if (mode === 'price-asc') return Number(a.dataset.price) - Number(b.dataset.price) || Number(a.dataset.index) - Number(b.dataset.index);
          if (mode === 'price-desc') return Number(b.dataset.price) - Number(a.dataset.price) || Number(a.dataset.index) - Number(b.dataset.index);
          if (mode === 'duration-asc') return Number(a.dataset.duration) - Number(b.dataset.duration) || Number(a.dataset.index) - Number(b.dataset.index);
          if (mode === 'duration-desc') return Number(b.dataset.duration) - Number(a.dataset.duration) || Number(a.dataset.index) - Number(b.dataset.index);
          return Number(a.dataset.index) - Number(b.dataset.index);
        })
        .forEach(function (li) {
          list.appendChild(li);
        });

      out.textContent = shown + ' of ' + items.length + ' services shown';
      none.hidden = shown !== 0;
      resetBtn.hidden = slot === 'all' && !q && mode === 'index';
    }

    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        slot = c.dataset.slotFilter;
        apply();
      });
    });

    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      apply();
    });

    sel.addEventListener('change', apply);

    resetBtn.addEventListener('click', function () {
      slot = 'all';
      query = '';
      searchInput.value = '';
      sel.value = 'index';
      apply();
    });

    apply();
    return v;
  }

  function findIndex(rows, id) {
    var g = validate(rows).good;
    for (var i = 0; i < g.length; i++) {
      if (g[i].service_id === id) return i;
    }
    return -1;
  }

  function renderDetail(root, rows, id) {
    var g = validate(rows).good;
    if (!id) {
      var sampleLinks = g.slice(0, 3).map(function (s) {
        return '<li><a href="service.html?id=' + encodeURIComponent(s.service_id) + '">' + esc(s.name) + ' (' + esc(s.service_id) + ')</a></li>';
      }).join('');
      root.innerHTML =
        '<h1>Select a service</h1>' +
        '<p>No <code>id</code> query parameter was provided. Choose a service below or browse the full catalog.</p>' +
        (sampleLinks ? '<ul>' + sampleLinks + '</ul>' : '') +
        '<p><a href="services.html">Browse all services</a></p>';
      document.title = 'Select a service | Slotwise';
      return null;
    }

    var i = findIndex(rows, id);
    if (i === -1) {
      root.innerHTML =
        '<h1>Service not found</h1>' +
        '<p>No valid service has the ID \u201c' + esc(id) + '\u201d.</p>' +
        '<p><a href="services.html">Browse all services</a></p>';
      document.title = 'Service not found | Slotwise';
      return null;
    }

    var s = g[i];
    var prev = i > 0
      ? '<a href="service.html?id=' + encodeURIComponent(g[i - 1].service_id) + '" rel="prev">&larr; Previous: ' + esc(g[i - 1].service_id) + '</a>'
      : '<span></span>';
    var next = i < g.length - 1
      ? '<a href="service.html?id=' + encodeURIComponent(g[i + 1].service_id) + '" rel="next">Next: ' + esc(g[i + 1].service_id) + ' &rarr;</a>'
      : '<span></span>';

    root.innerHTML =
      '<nav aria-label="Breadcrumb" class="crumbs"><a href="services.html">Services</a> / <span aria-current="page">' + esc(s.service_id) + '</span></nav>' +
      '<h1>' + esc(s.name) + '</h1>' +
      '<p class="id-line">Service ID: <code>' + esc(s.service_id) + '</code></p>' +
      '<dl class="facts">' +
      '<div><dt>Duration (<code>duration_min</code>)</dt><dd><time datetime="PT' + esc(s.duration_min) + 'M">' + dur(s.duration_min) + '</time></dd></div>' +
      '<div><dt>Price (<code>price</code>)</dt><dd>' + money(s.price) + '</dd></div>' +
      '<div><dt>Available slot (<code>available_slot</code>)</dt><dd><time datetime="' + esc(s.available_slot) + '">' + esc(s.available_slot) + '</time></dd></div>' +
      '</dl>' +
      '<p class="note">Online booking submission is not active in Task 1. The interactive booking form and mock API integration belong to Tasks 2 and 3.</p>' +
      '<div class="pager">' + prev + next + '</div>';

    document.title = s.name + ' (' + s.service_id + ') | Slotwise';
    return s;
  }

  window.Slotwise = {
    validate: validate,
    money: money,
    dur: dur,
    slots: slots,
    renderHome: renderHome,
    renderServices: renderServices,
    renderDetail: renderDetail,
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      var page = document.body.getAttribute('data-page');
      var rows = window.SERVICES_RAW || [];
      var q = new URLSearchParams(location.search);
      if (page === 'home') renderHome(document.getElementById('slots-root'), document.getElementById('quick-root'), rows);
      if (page === 'services') renderServices(document.getElementById('services-root'), rows, q.get('slot'));
      if (page === 'detail') renderDetail(document.getElementById('detail-root'), rows, q.get('id'));
    });
  }
})();
