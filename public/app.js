// ===================================================================
// Mail Mo — Email Marketing Tool
// ===================================================================

(function () {
  'use strict';

  // ===== APP STATE =====
  var state = {
    currentStep: 0,
    credentials: { email: '', appPassword: '' },
    template: { subject: '', body: '' },
    contacts: [],
    variables: [],
    sendResults: [],
    resumeFile: null,
  };

  // ===== HELPERS =====
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toast-container');
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () { el.remove(); }, 4000);
  }

  function extractVariables(text) {
    var matches = text.match(/\{\{(\w+)\}\}/g) || [];
    var unique = {};
    matches.forEach(function (m) {
      unique[m.replace(/\{\{|\}\}/g, '')] = true;
    });
    return Object.keys(unique);
  }

  function renderTemplateStr(template, data) {
    return template.replace(/\{\{(\w+)\}\}/g, function (_, key) {
      return data[key] !== undefined ? data[key] : '{{' + key + '}}';
    });
  }

  function apiPost(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(function (res) { return res.json(); });
  }

  function parseCSV(text) {
    var lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return { headers: [], rows: [] };

    function splitCSVLine(line) {
      var result = [];
      var current = '';
      var inQuotes = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    }

    var headers = splitCSVLine(lines[0]).map(function (h) {
      return h.toLowerCase().replace(/[^a-z0-9]/g, '_');
    });
    var rows = [];
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var vals = splitCSVLine(lines[i]);
      var obj = {};
      headers.forEach(function (h, j) { obj[h] = vals[j] || ''; });
      rows.push(obj);
    }
    return { headers: headers, rows: rows };
  }

  // ===== HERO → WIZARD =====
  function showWizard() {
    var hero = document.getElementById('hero');
    var stepper = document.getElementById('stepper');
    var panels = document.getElementById('main-panels');

    if (hero) hero.style.display = 'none';
    if (stepper) stepper.style.display = 'flex';
    if (panels) panels.style.display = 'block';

    goToStep(0);
  }

  var heroBtn = document.getElementById('btn-get-started');
  if (heroBtn) {
    heroBtn.addEventListener('click', showWizard);
  }

  // ===== STEP NAVIGATION =====
  function goToStep(step) {
    if (step < 0 || step > 3) return;
    state.currentStep = step;

    var items = document.querySelectorAll('.step-item');
    var lines = document.querySelectorAll('.step-line');

    items.forEach(function (el, i) {
      el.classList.remove('active', 'done');
      if (i < step) el.classList.add('done');
      if (i === step) el.classList.add('active');
    });

    lines.forEach(function (el, i) {
      if (i < step) el.classList.add('done');
      else el.classList.remove('done');
    });

    var panels = document.querySelectorAll('.panel');
    panels.forEach(function (el, i) {
      if (i === step) el.classList.add('active');
      else el.classList.remove('active');
    });

    switch (step) {
      case 0: renderCredentials(); break;
      case 1: renderTemplate(); break;
      case 2: renderContacts(); break;
      case 3: renderPreview(); break;
    }
  }

  // ===== STEP 1: CREDENTIALS =====
  function renderCredentials() {
    var panel = document.getElementById('panel-credentials');
    panel.innerHTML =
      '<div class="card">' +
        '<h2 class="card-title">Hook up your Gmail ✉️</h2>' +
        '<p class="card-subtitle">' +
          'Pop in your Gmail address and an App Password so Mail Mo can send campaigns on your behalf. ' +
          'Nothing gets saved — it all stays right here in your browser.' +
        '</p>' +
        '<div class="form-group">' +
          '<label class="form-label" for="cred-email">Gmail Address</label>' +
          '<input class="form-input" id="cred-email" type="email" placeholder="you@gmail.com" value="' + escapeHTML(state.credentials.email) + '" autocomplete="email" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="cred-password">App Password</label>' +
          '<input class="form-input" id="cred-password" type="password" placeholder="xxxx xxxx xxxx xxxx" value="' + escapeHTML(state.credentials.appPassword) + '" />' +
          '<p class="form-hint">' +
            'Grab one from <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">Google Account → App Passwords</a> (need 2-Step Verification). Not sure how? Check the <a href="/tutorial">tutorial</a>.' +
          '</p>' +
        '</div>' +
        '<div class="btn-row btn-row-between">' +
          '<button class="btn btn-secondary" id="btn-test-connection">⚡ Test Connection</button>' +
          '<button class="btn btn-primary" id="btn-cred-next">Next → Template</button>' +
        '</div>' +
      '</div>';

    var emailInput = document.getElementById('cred-email');
    var passInput = document.getElementById('cred-password');

    emailInput.addEventListener('input', function () {
      state.credentials.email = emailInput.value.trim();
    });
    passInput.addEventListener('input', function () {
      state.credentials.appPassword = passInput.value.trim();
    });

    document.getElementById('btn-test-connection').addEventListener('click', function () {
      var btn = document.getElementById('btn-test-connection');
      if (!state.credentials.email || !state.credentials.appPassword) {
        toast('Please enter both email and app password', 'error');
        return;
      }
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Testing…';
      apiPost('/api/test', {
        email: state.credentials.email,
        appPassword: state.credentials.appPassword,
      }).then(function (res) {
        if (res.success) {
          toast('Connection works! You\'re all set.', 'success');
        } else {
          toast(res.error || 'Connection failed', 'error');
        }
        btn.disabled = false;
        btn.textContent = '⚡ Test Connection';
      }).catch(function () {
        toast('Could not reach server', 'error');
        btn.disabled = false;
        btn.textContent = '⚡ Test Connection';
      });
    });

    document.getElementById('btn-cred-next').addEventListener('click', function () {
      if (!state.credentials.email || !state.credentials.appPassword) {
        toast('Fill in your credentials first!', 'error');
        return;
      }
      goToStep(1);
    });
  }

  // ===== STEP 2: TEMPLATE =====
  function renderTemplate() {
    var panel = document.getElementById('panel-template');
    panel.innerHTML =
      '<div class="card">' +
        '<h2 class="card-title">Write your campaign ✍️</h2>' +
        '<p class="card-subtitle">' +
          'Craft your email subject and body. Drop in <code style="color:var(--purple);background:var(--purple-light);padding:2px 8px;border-radius:6px;font-weight:600;">{{variable}}</code> placeholders anywhere you want personalized bits — Mail Mo will swap them out with each contact\'s info.' +
        '</p>' +
        '<div class="form-group">' +
          '<label class="form-label" for="tpl-subject">Subject Line</label>' +
          '<input class="form-input" id="tpl-subject" type="text" placeholder="e.g. Quick question about {{company}}" value="' + escapeHTML(state.template.subject) + '" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="tpl-body">Email Body</label>' +
          '<textarea class="form-textarea" id="tpl-body" placeholder="Hey {{name}},\n\nI came across {{company}} and love what you\'re working on...\n\nCheers,\nYour Name">' + escapeHTML(state.template.body) + '</textarea>' +
          '<p class="form-hint">Use any variable — {{name}}, {{company}}, {{role}}, whatever you need.</p>' +
        '</div>' +
        '<div id="var-chips-area"></div>' +
        '<div class="form-group" style="margin-top:24px;">' +
          '<label class="form-label">Attach Resume (optional)</label>' +
          '<div class="resume-upload-area" id="resume-upload-area">' +
            '<input type="file" id="resume-input" accept=".pdf,.doc,.docx" style="display:none;" />' +
            '<div id="resume-placeholder" class="resume-placeholder">' +
              '<div class="resume-upload-icon">📎</div>' +
              '<div class="resume-upload-text">Click to attach your resume</div>' +
              '<div class="resume-upload-hint">PDF, DOC, or DOCX — max 5 MB</div>' +
            '</div>' +
            '<div id="resume-attached" class="resume-attached" style="display:none;">' +
              '<div class="resume-file-info">' +
                '<span class="resume-file-icon">📄</span>' +
                '<span class="resume-file-name" id="resume-file-name"></span>' +
                '<span class="resume-file-size" id="resume-file-size"></span>' +
              '</div>' +
              '<button class="btn btn-ghost resume-remove-btn" id="btn-remove-resume" type="button">✕ Remove</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="btn-row btn-row-between">' +
          '<button class="btn btn-secondary" id="btn-tpl-back">← Connect</button>' +
          '<button class="btn btn-primary" id="btn-tpl-next">Next → Audience</button>' +
        '</div>' +
      '</div>';

    var subjectInput = document.getElementById('tpl-subject');
    var bodyInput = document.getElementById('tpl-body');

    function updateVars() {
      state.template.subject = subjectInput.value;
      state.template.body = bodyInput.value;
      var vars = extractVariables(subjectInput.value + ' ' + bodyInput.value);
      state.variables = vars;
      renderChips(vars);
    }

    subjectInput.addEventListener('input', updateVars);
    bodyInput.addEventListener('input', updateVars);
    updateVars();

    // Resume upload
    var resumeInput = document.getElementById('resume-input');
    var resumePlaceholder = document.getElementById('resume-placeholder');
    var resumeAttached = document.getElementById('resume-attached');

    function showResumeState() {
      if (state.resumeFile) {
        resumePlaceholder.style.display = 'none';
        resumeAttached.style.display = 'flex';
        document.getElementById('resume-file-name').textContent = state.resumeFile.name;
        var sizeKB = (state.resumeFile.size / 1024).toFixed(1);
        document.getElementById('resume-file-size').textContent = sizeKB > 1024 ? (sizeKB / 1024).toFixed(1) + ' MB' : sizeKB + ' KB';
      } else {
        resumePlaceholder.style.display = '';
        resumeAttached.style.display = 'none';
      }
    }
    showResumeState();

    resumePlaceholder.addEventListener('click', function () { resumeInput.click(); });

    resumeInput.addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        toast('File too large — max 5 MB', 'error');
        return;
      }
      state.resumeFile = file;
      showResumeState();
      toast('Resume attached!', 'success');
    });

    document.getElementById('btn-remove-resume').addEventListener('click', function (e) {
      e.stopPropagation();
      state.resumeFile = null;
      resumeInput.value = '';
      showResumeState();
      toast('Resume removed', 'info');
    });

    document.getElementById('btn-tpl-back').addEventListener('click', function () { goToStep(0); });
    document.getElementById('btn-tpl-next').addEventListener('click', function () {
      if (!state.template.subject.trim() || !state.template.body.trim()) {
        toast('Fill in both subject and body!', 'error');
        return;
      }
      goToStep(2);
    });
  }

  function renderChips(vars) {
    var area = document.getElementById('var-chips-area');
    if (!vars.length) { area.innerHTML = ''; return; }
    area.innerHTML =
      '<p style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px;">Detected variables:</p>' +
      '<div class="var-chips">' +
        vars.map(function (v) { return '<span class="var-chip">{{' + v + '}}</span>'; }).join('') +
      '</div>';
  }

  // ===== STEP 3: CONTACTS =====
  function renderContacts() {
    var panel = document.getElementById('panel-contacts');
    var cols = ['email'];
    state.variables.forEach(function (v) {
      if (v !== 'email' && cols.indexOf(v) === -1) cols.push(v);
    });

    var colHeaders = cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '<th style="width:50px;"></th>';
    var varLabels = cols.map(function (c) {
      return '<code style="color:var(--purple);background:var(--purple-light);padding:2px 8px;border-radius:6px;font-weight:600;">{{' + c + '}}</code>';
    }).join(', ');

    panel.innerHTML =
      '<div class="card">' +
        '<h2 class="card-title">Build your audience 📋</h2>' +
        '<p class="card-subtitle">' +
          'Drop a CSV or type in contacts by hand. You\'ll need columns for: ' + varLabels + '.' +
        '</p>' +
        '<div class="upload-area" id="upload-area">' +
          '<div class="upload-icon">📎</div>' +
          '<div class="upload-text">Drop a CSV file here or click to browse</div>' +
          '<div class="upload-hint">First row = headers (email, name, company, …)</div>' +
          '<input type="file" id="csv-input" accept=".csv,.txt" style="display:none;" />' +
        '</div>' +
        '<div class="divider">or type them in</div>' +
        '<div class="table-wrap" id="table-wrap">' +
          '<table class="contacts-table" id="contacts-table">' +
            '<thead><tr>' + colHeaders + '</tr></thead>' +
            '<tbody id="contacts-tbody"></tbody>' +
          '</table>' +
        '</div>' +
        '<div style="margin-top:12px; display:flex; gap:12px; align-items:center;">' +
          '<button class="btn btn-secondary" id="btn-add-row">+ Add Row</button>' +
          '<span class="contact-count" id="contact-count">0 contacts</span>' +
        '</div>' +
        '<div class="btn-row btn-row-between">' +
          '<button class="btn btn-secondary" id="btn-contacts-back">← Template</button>' +
          '<button class="btn btn-primary" id="btn-contacts-next">Next → Preview & Send</button>' +
        '</div>' +
      '</div>';

    var tbody = document.getElementById('contacts-tbody');
    var countEl = document.getElementById('contact-count');

    function syncTable() {
      tbody.innerHTML = '';
      state.contacts.forEach(function (contact, idx) {
        var tr = document.createElement('tr');
        cols.forEach(function (col) {
          var td = document.createElement('td');
          var inp = document.createElement('input');
          inp.value = contact[col] || '';
          inp.placeholder = col;
          inp.addEventListener('input', function () {
            state.contacts[idx][col] = inp.value;
          });
          td.appendChild(inp);
          tr.appendChild(td);
        });
        var tdDel = document.createElement('td');
        var btnDel = document.createElement('button');
        btnDel.className = 'btn-icon';
        btnDel.innerHTML = '✕';
        btnDel.title = 'Remove';
        btnDel.addEventListener('click', function () {
          state.contacts.splice(idx, 1);
          syncTable();
        });
        tdDel.appendChild(btnDel);
        tr.appendChild(tdDel);
        tbody.appendChild(tr);
      });
      countEl.textContent = state.contacts.length + ' contact' + (state.contacts.length !== 1 ? 's' : '');
    }

    function addEmptyRow() {
      var row = {};
      cols.forEach(function (c) { row[c] = ''; });
      state.contacts.push(row);
      syncTable();
      var lastRow = tbody.lastElementChild;
      if (lastRow) {
        var firstInput = lastRow.querySelector('input');
        if (firstInput) firstInput.focus();
      }
    }

    document.getElementById('btn-add-row').addEventListener('click', addEmptyRow);

    var uploadArea = document.getElementById('upload-area');
    var csvInput = document.getElementById('csv-input');

    uploadArea.addEventListener('click', function () { csvInput.click(); });
    uploadArea.addEventListener('dragover', function (e) {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    uploadArea.addEventListener('dragleave', function () {
      uploadArea.classList.remove('dragover');
    });
    uploadArea.addEventListener('drop', function (e) {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      var file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    });
    csvInput.addEventListener('change', function () {
      if (csvInput.files[0]) handleFile(csvInput.files[0]);
    });

    function handleFile(file) {
      var reader = new FileReader();
      reader.onload = function (e) {
        var result = parseCSV(e.target.result);
        if (!result.headers.includes('email')) {
          toast('CSV needs an "email" column!', 'error');
          return;
        }
        state.contacts = result.rows;
        syncTable();
        toast('Loaded ' + result.rows.length + ' contacts!', 'success');
      };
      reader.readAsText(file);
    }

    if (state.contacts.length === 0) {
      addEmptyRow();
    } else {
      syncTable();
    }

    document.getElementById('btn-contacts-back').addEventListener('click', function () { goToStep(1); });
    document.getElementById('btn-contacts-next').addEventListener('click', function () {
      state.contacts = state.contacts.filter(function (c) { return c.email && c.email.trim(); });
      if (state.contacts.length === 0) {
        toast('Add at least one contact with an email!', 'error');
        return;
      }
      goToStep(3);
    });
  }

  // ===== STEP 4: PREVIEW & SEND =====
  function renderPreview() {
    var panel = document.getElementById('panel-preview');

    var previews = state.contacts.map(function (contact) {
      return {
        to: contact.email,
        subject: renderTemplateStr(state.template.subject, contact),
        body: renderTemplateStr(state.template.body, contact),
        contact: contact,
      };
    });

    var previewCards = previews.map(function (p, i) {
      return '<div class="preview-card" id="preview-' + i + '">' +
        '<div class="preview-to">To: ' + escapeHTML(p.to) + '</div>' +
        '<div class="preview-subject">' + escapeHTML(p.subject) + '</div>' +
        '<div class="preview-body">' + escapeHTML(p.body) + '</div>' +
        '<div class="preview-status" id="status-' + i + '"></div>' +
      '</div>';
    }).join('');

    panel.innerHTML =
      '<div class="card">' +
        '<h2 class="card-title">Ready to launch! 🚀</h2>' +
        '<p class="card-subtitle">' +
          'Here\'s how each email will look. Give them a once-over, then smash that send button.' +
        '</p>' +
        (state.resumeFile
          ? '<div class="resume-indicator">' +
              '<span class="resume-indicator-icon">📎</span>' +
              '<span class="resume-indicator-text">Attaching: <strong>' + escapeHTML(state.resumeFile.name) + '</strong></span>' +
            '</div>'
          : '') +
        '<div class="send-summary" id="send-summary" style="display:none;">' +
          '<div class="summary-stat"><div class="stat-value total-color" id="stat-total">0</div><div class="stat-label">Total</div></div>' +
          '<div class="summary-stat"><div class="stat-value success-color" id="stat-success">0</div><div class="stat-label">Sent</div></div>' +
          '<div class="summary-stat"><div class="stat-value error-color" id="stat-failed">0</div><div class="stat-label">Failed</div></div>' +
        '</div>' +
        '<div class="progress-container" id="progress-area" style="display:none;">' +
          '<div class="progress-bar"><div class="progress-fill" id="progress-fill"></div></div>' +
          '<div class="progress-text" id="progress-text">Sending…</div>' +
        '</div>' +
        '<div id="preview-list">' + previewCards + '</div>' +
        '<div class="btn-row btn-row-between">' +
          '<button class="btn btn-secondary" id="btn-preview-back">← Audience</button>' +
          '<button class="btn btn-success" id="btn-send-all">📬 Send All (' + previews.length + ')</button>' +
        '</div>' +
      '</div>';

    document.getElementById('btn-preview-back').addEventListener('click', function () { goToStep(2); });

    document.getElementById('btn-send-all').addEventListener('click', async function () {
      var btn = document.getElementById('btn-send-all');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Sending…';

      var progressArea = document.getElementById('progress-area');
      var progressFill = document.getElementById('progress-fill');
      var progressText = document.getElementById('progress-text');
      var summaryEl = document.getElementById('send-summary');
      progressArea.style.display = 'block';

      var sent = 0;
      var failed = 0;
      var total = previews.length;

      for (var i = 0; i < previews.length; i++) {
        var statusEl = document.getElementById('status-' + i);
        statusEl.innerHTML = '<span class="badge badge-pending">Sending…</span>';

        try {
          var formData = new FormData();
          formData.append('email', state.credentials.email);
          formData.append('appPassword', state.credentials.appPassword);
          formData.append('to', previews[i].to);
          formData.append('subject', previews[i].subject);
          formData.append('body', previews[i].body.replace(/\n/g, '<br/>'));
          if (state.resumeFile) {
            formData.append('resume', state.resumeFile);
          }

          var res = await fetch('/api/send', {
            method: 'POST',
            body: formData,
          }).then(function (r) { return r.json(); });

          if (res.success) {
            sent++;
            statusEl.innerHTML = '<span class="badge badge-success">✓ Sent</span>';
          } else {
            failed++;
            statusEl.innerHTML = '<span class="badge badge-error">✕ ' + escapeHTML(res.error || 'Failed') + '</span>';
          }
        } catch (err) {
          failed++;
          statusEl.innerHTML = '<span class="badge badge-error">✕ Network error</span>';
        }

        var pct = Math.round(((i + 1) / total) * 100);
        progressFill.style.width = pct + '%';
        progressText.textContent = (i + 1) + ' of ' + total + ' processed';

        if (i < previews.length - 1) {
          await new Promise(function (r) { setTimeout(r, 1200); });
        }
      }

      summaryEl.style.display = 'grid';
      document.getElementById('stat-total').textContent = total;
      document.getElementById('stat-success').textContent = sent;
      document.getElementById('stat-failed').textContent = failed;
      progressText.textContent = 'All done!';
      btn.innerHTML = '✓ Campaign complete';

      if (failed === 0) {
        toast('All ' + sent + ' emails sent! 🎉', 'success');
      } else {
        toast(sent + ' sent, ' + failed + ' failed', 'error');
      }
    });
  }

  // ===== INIT =====
  document.querySelectorAll('.step-item').forEach(function (el) {
    el.addEventListener('click', function () {
      var step = parseInt(el.dataset.step, 10);
      goToStep(step);
    });
  });
})();
