// Slotwise: in-browser validation runner for tests.html.
// Uses window.SERVICES_RAW (practice-data.csv) plus clearly labeled synthetic edge-case inputs.
(function () {
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function runSuite() {
    var S = window.Slotwise;
    var rows = window.SERVICES_RAW || [];
    var sandbox = document.getElementById('sandbox-dom');
    var cases = [];

    // T01: Normal input (all 24 records from practice-data.csv)
    (function () {
      var v = S.validate(rows);
      var slotList = S.slots(v.good);
      sandbox.innerHTML = '<div id="t-slots"></div><div id="t-quick"></div><div id="t-services"></div>';
      S.renderHome(document.getElementById('t-slots'), document.getElementById('t-quick'), rows);
      S.renderServices(document.getElementById('t-services'), rows, 'all');
      var cards = document.querySelectorAll('#t-services .card').length;
      var ok = rows.length === 24 && v.good.length === 24 && v.bad.length === 0 &&
        slotList.join(',') === '09:00,11:00,15:30' && cards === 24;
      cases.push({
        test_id: 'T01',
        test_case: 'Normal input',
        expected: '24 valid records accepted, 0 rejected, 3 slots (09:00, 11:00, 15:30), 24 cards rendered',
        observed: v.good.length + ' valid, ' + v.bad.length + ' rejected, slots [' + slotList.join(', ') + '], ' + cards + ' cards rendered',
        pass_fail: ok ? 'PASS' : 'FAIL',
        evidence: 'tests.html & js/data.js (built from data/practice-data.csv)',
      });
    })();

    // T02: Missing or empty input (synthetic empty array + synthetic missing fields)
    (function () {
      var vEmpty = S.validate([]);
      sandbox.innerHTML = '<div id="t-empty"></div>';
      S.renderServices(document.getElementById('t-empty'), [], 'all');
      var emptyMsg = document.querySelector('#t-empty .empty');

      var syntheticMissing = [
        { service_id: 'SERVICE-9001', name: '', duration_min: 30, price: '', available_slot: '11:00' },
        { service_id: '', name: 'Synthetic Missing ID', duration_min: '', price: 150, available_slot: '' },
      ];
      var vMissing = S.validate(syntheticMissing);
      sandbox.innerHTML = '<div id="t-missing"></div>';
      S.renderServices(document.getElementById('t-missing'), syntheticMissing, 'all');
      var issuesEl = document.querySelector('#t-missing .issues');

      var ok = vEmpty.good.length === 0 && Boolean(emptyMsg) &&
        vMissing.good.length === 0 && vMissing.bad.length === 2 && Boolean(issuesEl);
      cases.push({
        test_id: 'T02',
        test_case: 'Missing or empty input',
        expected: 'Empty dataset shows friendly empty state; 2 synthetic missing-field rows rejected without silent replacement',
        observed: 'Empty state rendered=' + Boolean(emptyMsg) + '; missing-field rows good=' + vMissing.good.length + ', bad=' + vMissing.bad.length + ', issues banner=' + Boolean(issuesEl),
        pass_fail: ok ? 'PASS' : 'FAIL',
        evidence: 'tests.html synthetic missing/empty cases; errors: ' + vMissing.bad.map(function (b) { return b.errors.join(', '); }).join(' | '),
      });
    })();

    // T03: Constraint violation (synthetic invalid ID, out-of-range duration, negative price, bad slot, duplicate ID)
    (function () {
      var syntheticInvalid = [
        { service_id: 'SERVICE-0001', name: 'Valid Baseline', duration_min: 30, price: 100, available_slot: '11:00' },
        { service_id: 'BAD-01', name: 'Synthetic Invalid ID', duration_min: 30, price: 120, available_slot: '11:00' },
        { service_id: 'SERVICE-9002', name: 'Synthetic Duration Zero', duration_min: 0, price: 120, available_slot: '11:00' },
        { service_id: 'SERVICE-9003', name: 'Synthetic Negative Price', duration_min: 45, price: -50, available_slot: '09:00' },
        { service_id: 'SERVICE-9004', name: 'Synthetic Bad Slot', duration_min: 45, price: 200, available_slot: '25:99' },
        { service_id: 'SERVICE-0001', name: 'Synthetic Duplicate ID', duration_min: 25, price: 199, available_slot: '15:30' },
      ];
      var v = S.validate(syntheticInvalid);
      var ok = v.good.length === 1 && v.bad.length === 5;
      cases.push({
        test_id: 'T03',
        test_case: 'Constraint violation',
        expected: '1 baseline valid record accepted; 5 synthetic constraint-violating rows rejected with explicit reasons',
        observed: v.good.length + ' valid, ' + v.bad.length + ' rejected',
        pass_fail: ok ? 'PASS' : 'FAIL',
        evidence: v.bad.map(function (b) { return (b.row.service_id || 'row ' + b.line) + ': ' + b.errors.join(', '); }).join(' | '),
      });
    })();

    // T04: Malformed non-array / null row resilience
    (function () {
      var vNonArr = S.validate(null);
      var vBadRows = S.validate([null, undefined, 42]);
      var ok = vNonArr.good.length === 0 && vNonArr.bad.length === 1 &&
        vBadRows.good.length === 0 && vBadRows.bad.length === 3;
      cases.push({
        test_id: 'T04',
        test_case: 'Malformed non-object input resilience',
        expected: 'Non-array (null) and primitive/null rows rejected safely without throwing TypeError',
        observed: 'non-array bad=' + vNonArr.bad.length + ', malformed rows bad=' + vBadRows.bad.length,
        pass_fail: ok ? 'PASS' : 'FAIL',
        evidence: 'No uncaught exception; errors recorded in validate().bad',
      });
    })();

    // T05: Filter, sort, and detail page rendering
    (function () {
      sandbox.innerHTML = '<div id="t-ui"></div><div id="t-detail"></div>';
      S.renderServices(document.getElementById('t-ui'), rows, '09:00');
      var visible0900 = document.querySelectorAll('#t-ui .card:not([hidden])').length;
      var statusText = document.querySelector('#t-ui .count').textContent;
      var detailItem = S.renderDetail(document.getElementById('t-detail'), rows, 'SERVICE-0001');
      var detailMissing = S.renderDetail(document.getElementById('t-detail'), rows, 'SERVICE-9999');
      var ok = visible0900 === 4 && statusText === '4 of 24 services shown' &&
        detailItem && detailItem.service_id === 'SERVICE-0001' && detailMissing === null;
      cases.push({
        test_id: 'T05',
        test_case: 'Interactive filter and detail routing',
        expected: 'Slot 09:00 shows 4 of 24 cards; SERVICE-0001 detail loads; unknown ID returns null cleanly',
        observed: 'visible=' + visible0900 + ', status="' + statusText + '", detail=' + (detailItem ? detailItem.service_id : 'null') + ', unknown=' + detailMissing,
        pass_fail: ok ? 'PASS' : 'FAIL',
        evidence: 'DOM filter + status live region + detail routing verified in sandbox DOM',
      });
    })();

    sandbox.innerHTML = '';
    return cases;
  }

  function renderResults(cases) {
    var tbody = document.getElementById('results');
    var summary = document.getElementById('summary');
    var passed = cases.filter(function (c) { return c.pass_fail === 'PASS'; }).length;

    summary.textContent = passed + ' of ' + cases.length + ' validation tests passed.';
    summary.className = passed === cases.length ? 'pass' : 'fail';

    tbody.innerHTML = cases
      .map(function (c) {
        var cls = c.pass_fail === 'PASS' ? 'pass' : 'fail';
        return (
          '<tr>' +
          '<td><code>' + esc(c.test_id) + '</code></td>' +
          '<td>' + esc(c.test_case) + '</td>' +
          '<td>' + esc(c.expected) + '</td>' +
          '<td>' + esc(c.observed) + '</td>' +
          '<td class="' + cls + '">' + esc(c.pass_fail) + '</td>' +
          '<td>' + esc(c.evidence) + '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function downloadCsv(cases) {
    var header = 'test_id,test_case,expected,observed,pass_fail,evidence';
    var lines = cases.map(function (c) {
      return [c.test_id, c.test_case, c.expected, c.observed, c.pass_fail, c.evidence].map(csvCell).join(',');
    });
    var csv = [header].concat(lines).join('\n') + '\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'validation-results.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var latest = runSuite();
    renderResults(latest);

    document.getElementById('rerun-tests').addEventListener('click', function () {
      latest = runSuite();
      renderResults(latest);
    });

    document.getElementById('download-csv').addEventListener('click', function () {
      downloadCsv(latest);
    });
  });
})();
