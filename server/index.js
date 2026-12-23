const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { db, initSchema } = require('./db');
const { seed } = require('./seed');
const { ROLE_MATRIX, getRolePolicy, hasCapability, hasModule } = require('./permissions');
const {
  verifyPassword,
  signToken,
  requireAuth,
  requireCapability,
  requireModule,
  customerFilter,
} = require('./auth');

initSchema();
seed(false);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const DEMO_PASSWORD_BY_EMAIL = {
  'elena.vance@nexgile.com': 'NexCS#2026',
  'marcus.chen@nexgile.com': 'NexPlan#2026',
  'carlos.mendez@nexgile.com': 'NexOps#2026',
  'anya.patel@nexgile.com': 'NexQE#2026',
  'david.k@nexgile.com': 'NexSC#2026',
  'priya.nair@nexgile.com': 'NexSvc#2026',
  'sarah.jenkins@apexaero.com': 'ApexPM#2026',
  'david.park@apexaero.com': 'ApexSC#2026',
  'liam.oconnor@medtechdiag.com': 'MedQual#2026',
  'maya.lin@voltdrive.io': 'VoltEng#2026',
  'alex.rivera@voltdrive.io': 'VoltSvc#2026',
};

function logAudit(user, entityType, entityId, action, details, customerAccountId = null) {
  db.prepare(`
    INSERT INTO audit_logs (id, actor, role, customer_account_id, entity_type, entity_id, action, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `LOG-${crypto.randomUUID().slice(0, 8)}`,
    user?.name || 'System',
    user?.role || 'System',
    customerAccountId || user?.customer_account_id || null,
    entityType,
    entityId,
    action,
    details,
    new Date().toISOString()
  );
}

function addNotification(customerAccountId, type, severity, title, message, entityRef) {
  db.prepare(`
    INSERT INTO notifications (id, customer_account_id, type, severity, title, message, entity_ref, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(`NTF-${crypto.randomUUID().slice(0, 8)}`, customerAccountId, type, severity, title, message, entityRef, new Date().toISOString());
}

function toCSV(rows) {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

// ---------- Health & Role Catalog ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Nexgile-FactoryIQ Portal API', timestamp: new Date().toISOString() });
});

app.get('/api/demo-accounts', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.user_type, u.role, u.title, u.customer_account_id, c.name as customer_name
    FROM users u
    LEFT JOIN customer_accounts c ON u.customer_account_id = c.id
    ORDER BY u.user_type DESC, u.role ASC
  `).all();

  const enriched = users.map((u) => {
    const policy = getRolePolicy(u.role);
    return {
      ...u,
      demo_password: DEMO_PASSWORD_BY_EMAIL[u.email] || '',
      modules: policy.modules,
      capabilities: policy.capabilities,
      canView: policy.canView,
      canDo: policy.canDo,
    };
  });
  res.json(enriched);
});

app.get('/api/roles/matrix', (req, res) => {
  res.json(ROLE_MATRIX);
});

// ---------- Auth ----------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = db.prepare(`
    SELECT u.*, c.name as customer_name
    FROM users u
    LEFT JOIN customer_accounts c ON u.customer_account_id = c.id
    WHERE lower(u.email) = lower(?)
  `).get(email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const policy = getRolePolicy(user.role);
  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    user_type: user.user_type,
    role: user.role,
    title: user.title,
    customer_account_id: user.customer_account_id,
    customer_name: user.customer_name || 'All Accounts (Internal)',
    modules: policy.modules,
    capabilities: policy.capabilities,
    canView: policy.canView,
    canDo: policy.canDo,
  };
  const token = signToken(safeUser);
  logAudit(safeUser, 'Session', safeUser.id, 'Login', `Signed in as ${safeUser.role}`);
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const policy = getRolePolicy(req.user.role);
  res.json({ ...req.user, ...policy });
});

// ---------- Dashboard Summary ----------
app.get('/api/dashboard', requireAuth, requireModule('dashboard'), (req, res) => {
  const cf = customerFilter(req.user);
  const accountParam = req.user.user_type === 'internal' && req.query.customer_account_id
    ? { sql: 'customer_account_id = ?', params: [req.query.customer_account_id] }
    : cf;

  const programs = db.prepare(`SELECT * FROM programs WHERE ${accountParam.sql}`).all(...accountParam.params);
  const projects = db.prepare(`SELECT * FROM projects WHERE ${accountParam.sql}`).all(...accountParam.params);
  const workOrders = db.prepare(`SELECT * FROM work_orders WHERE ${accountParam.sql}`).all(...accountParam.params);
  const ncrs = db.prepare(`SELECT * FROM ncrs WHERE ${accountParam.sql}`).all(...accountParam.params);
  const shipments = db.prepare(`SELECT * FROM shipments WHERE ${accountParam.sql}`).all(...accountParam.params);
  const rmas = db.prepare(`SELECT * FROM rmas WHERE ${accountParam.sql}`).all(...accountParam.params);
  const ecos = db.prepare(`SELECT * FROM ecos WHERE ${accountParam.sql}`).all(...accountParam.params);
  const sites = db.prepare(`SELECT * FROM sites`).all();
  const certs = db.prepare(`SELECT * FROM certifications`).all();
  const canViewInternalDocs = hasCapability(req.user, 'internal_docs:view');
  const docs = db.prepare(`
    SELECT * FROM documents
    WHERE (${accountParam.sql} OR customer_account_id IS NULL)
    ${!canViewInternalDocs ? 'AND customer_visible = 1' : ''}
  `).all(...accountParam.params);

  const avgOtd = programs.length
    ? Math.round(programs.reduce((s, p) => s + p.on_time_pct, 0) / programs.length)
    : 0;
  const avgYield = workOrders.length
    ? +(workOrders.reduce((s, w) => s + w.yield_pct, 0) / workOrders.length).toFixed(1)
    : 0;
  const openNcrs = ncrs.filter((n) => n.status !== 'Closed').length;
  const avgUtil = sites.length
    ? Math.round(sites.reduce((s, st) => s + st.utilization_pct, 0) / sites.length)
    : 0;

  const healthBreakdown = {
    Green: projects.filter((p) => p.health === 'Green').length,
    Yellow: projects.filter((p) => p.health === 'Yellow').length,
    Red: projects.filter((p) => p.health === 'Red').length,
  };

  const predictiveInsights = [];
  projects.filter((p) => p.health === 'Red' || p.risk_flag).forEach((p) => {
    predictiveInsights.push({
      id: `RISK-${p.id}`,
      severity: p.health === 'Red' ? 'critical' : 'warning',
      category: p.risk_flag || 'Schedule Risk',
      title: `${p.code}: ${p.name}`,
      detail: p.status_note || 'Milestone slippage detected against baseline.',
      action: 'Review critical path & supplier allocation',
    });
  });
  shipments.filter((s) => s.exception_alert).forEach((s) => {
    predictiveInsights.push({
      id: `RISK-${s.id}`,
      severity: 'warning',
      category: 'Supply Disruption',
      title: `Shipment ${s.shipment_number} (${s.status})`,
      detail: s.exception_alert,
      action: 'Expedite customs / carrier reroute',
    });
  });
  certs.filter((c) => c.status !== 'Valid').forEach((c) => {
    predictiveInsights.push({
      id: `RISK-${c.id}`,
      severity: c.status === 'Renewal Urgent' ? 'critical' : 'warning',
      category: 'Compliance Expiry',
      title: `${c.standard} (${c.site_id})`,
      detail: `Expires ${c.expiry_date}. ${c.renewal_task || ''}`,
      action: 'Complete audit readiness bundle',
    });
  });

  const trendSeries = [
    { month: 'Jul', otd: 91, yield: 97.6, capacity: 78 },
    { month: 'Aug', otd: 93, yield: 98.1, capacity: 80 },
    { month: 'Sep', otd: 92, yield: 98.4, capacity: 82 },
    { month: 'Oct', otd: 90, yield: 97.9, capacity: 84 },
    { month: 'Nov', otd: 88, yield: 98.2, capacity: 85 },
    { month: 'Dec', otd: avgOtd, yield: avgYield, capacity: avgUtil },
  ];

  res.json({
    kpis: {
      programsCount: programs.length,
      projectsCount: projects.length,
      onTimeDeliveryPct: avgOtd,
      avgYieldPct: avgYield,
      openNcrs,
      capacityUtilPct: avgUtil,
      activeRmas: rmas.length,
      pendingEcos: ecos.filter((e) => e.status !== 'Released').length,
      expiringCerts: certs.filter((c) => c.status !== 'Valid').length,
      docsCount: docs.length,
    },
    healthBreakdown,
    predictiveInsights,
    trendSeries,
    sites,
    recentPrograms: programs,
    recentProjects: projects,
    recentShipments: shipments,
    recentDocs: docs.slice(0, 5),
    customerAccounts: req.user.user_type === 'internal'
      ? db.prepare('SELECT * FROM customer_accounts').all()
      : db.prepare('SELECT * FROM customer_accounts WHERE id = ?').all(req.user.customer_account_id),
  });
});

// ---------- Module A: Programs / Projects / Milestones / Stage Gates / Work Orders / BOM / ECO ----------
app.get('/api/programs', requireAuth, requireModule('programs'), (req, res) => {
  const cf = customerFilter(req.user, 'p.customer_account_id');
  const programs = db.prepare(`
    SELECT p.*, c.name as customer_name, s.name as site_name
    FROM programs p
    JOIN customer_accounts c ON p.customer_account_id = c.id
    JOIN sites s ON p.site_id = s.id
    WHERE ${cf.sql}
    ORDER BY p.code
  `).all(...cf.params);

  const projects = db.prepare(`
    SELECT pr.*, s.name as site_name, c.name as customer_name
    FROM projects pr
    JOIN sites s ON pr.site_id = s.id
    JOIN customer_accounts c ON pr.customer_account_id = c.id
    WHERE ${customerFilter(req.user, 'pr.customer_account_id').sql}
    ORDER BY pr.code
  `).all(...cf.params);

  const projectIds = projects.map((p) => p.id);
  const placeholders = projectIds.length ? projectIds.map(() => '?').join(',') : "''";

  const milestones = projectIds.length
    ? db.prepare(`SELECT * FROM milestones WHERE project_id IN (${placeholders}) ORDER BY planned_start`).all(...projectIds)
    : [];
  const stageGates = projectIds.length
    ? db.prepare(`SELECT * FROM stage_gates WHERE project_id IN (${placeholders}) ORDER BY gate_name`).all(...projectIds)
    : [];
  const workOrders = db.prepare(`
    SELECT * FROM work_orders WHERE ${cf.sql.replace('p.', '')} ORDER BY updated_at DESC
  `).all(...cf.params);
  const bomItems = db.prepare(`
    SELECT * FROM bom_items WHERE ${cf.sql.replace('p.', '')} ORDER BY part_number
  `).all(...cf.params);
  const ecos = db.prepare(`
    SELECT * FROM ecos WHERE ${cf.sql.replace('p.', '')} ORDER BY created_at DESC
  `).all(...cf.params);

  res.json({ programs, projects, milestones, stageGates, workOrders, bomItems, ecos });
});

app.post('/api/projects', requireAuth, requireCapability('projects:create'), (req, res) => {
  const { program_id, code, name, stage, health, owner, site_id, target_date, status_note } = req.body;
  const program = db.prepare('SELECT * FROM programs WHERE id = ?').get(program_id);
  if (!program) return res.status(400).json({ error: 'Invalid program_id' });
  if (req.user.user_type === 'customer' && program.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden: Cross-customer access denied' });
  }
  const id = `PROJ-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO projects (id, program_id, customer_account_id, code, name, stage, health, owner, site_id, progress_pct, start_date, target_date, status_note, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, program_id, program.customer_account_id, code, name, stage || 'NPI', health || 'Green', owner || req.user.name, site_id || program.site_id, 10, now.slice(0, 10), target_date || '2027-06-30', status_note || 'Project initialized.', now);
  logAudit(req.user, 'Project', id, 'Created', `Created project ${code} (${name})`, program.customer_account_id);
  res.status(201).json(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
});

app.patch('/api/milestones/:id', requireAuth, requireCapability('milestones:update'), (req, res) => {
  const ms = db.prepare('SELECT * FROM milestones WHERE id = ?').get(req.params.id);
  if (!ms) return res.status(404).json({ error: 'Milestone not found' });
  const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(ms.project_id);
  if (req.user.user_type === 'customer' && proj.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const { status, delay_reason, actual_end } = req.body;
  db.prepare(`UPDATE milestones SET status = ?, delay_reason = ?, actual_end = ? WHERE id = ?`)
    .run(status ?? ms.status, delay_reason ?? ms.delay_reason, actual_end ?? ms.actual_end, ms.id);
  logAudit(req.user, 'Milestone', ms.id, 'Updated', `Status set to ${status ?? ms.status}`, proj.customer_account_id);
  res.json(db.prepare('SELECT * FROM milestones WHERE id = ?').get(ms.id));
});

app.post('/api/ecos', requireAuth, requireCapability('eco:create'), (req, res) => {
  const { project_id, title, type, revision_from, revision_to, impact_summary } = req.body;
  const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!proj) return res.status(400).json({ error: 'Invalid project_id' });
  if (req.user.user_type === 'customer' && proj.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const id = `ECO-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const ecoNumber = `${type || 'ECO'}-2026-${Math.floor(600 + Math.random() * 399)}`;
  db.prepare(`
    INSERT INTO ecos (id, eco_number, project_id, customer_account_id, title, type, revision_from, revision_to, impact_summary, status, owner, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, ecoNumber, project_id, proj.customer_account_id, title, type || 'ECO', revision_from || 'Rev A', revision_to || 'Rev B', impact_summary || '', 'Pending Approval', req.user.name, new Date().toISOString().slice(0, 10));
  addNotification(proj.customer_account_id, 'ECO Change', 'warning', `${ecoNumber} Created`, title, ecoNumber);
  logAudit(req.user, 'ECO', ecoNumber, 'Created', title, proj.customer_account_id);
  res.status(201).json(db.prepare('SELECT * FROM ecos WHERE id = ?').get(id));
});

app.patch('/api/ecos/:id', requireAuth, requireCapability('eco:approve'), (req, res) => {
  const eco = db.prepare('SELECT * FROM ecos WHERE id = ?').get(req.params.id);
  if (!eco) return res.status(404).json({ error: 'ECO not found' });
  if (req.user.user_type === 'customer' && eco.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const nextStatus = req.body.status || 'Released';
  db.prepare('UPDATE ecos SET status = ? WHERE id = ?').run(nextStatus, eco.id);
  logAudit(req.user, 'ECO', eco.eco_number, 'Status Updated', `Marked ${nextStatus}`, eco.customer_account_id);
  res.json(db.prepare('SELECT * FROM ecos WHERE id = ?').get(eco.id));
});

// ---------- Module B: Production Visibility ----------
app.get('/api/production', requireAuth, requireModule('production'), (req, res) => {
  const cf = customerFilter(req.user);
  const sites = db.prepare('SELECT * FROM sites').all();
  const lines = db.prepare(`
    SELECT l.*, s.name as site_name, s.region
    FROM production_lines l
    JOIN sites s ON l.site_id = s.id
    ORDER BY s.name, l.name
  `).all();
  const workOrders = db.prepare(`SELECT * FROM work_orders WHERE ${cf.sql} ORDER BY wo_number`).all(...cf.params);
  const defects = db.prepare(`SELECT * FROM defect_records WHERE ${cf.sql} ORDER BY count DESC`).all(...cf.params);

  const totalDefects = defects.reduce((s, d) => s + d.count, 0) || 1;
  let cum = 0;
  const pareto = defects.map((d) => {
    cum += d.count;
    return { ...d, cumulative_pct: Math.round((cum / totalDefects) * 100) };
  });

  const canDeepView = hasCapability(req.user, 'production:deep_view');
  const safeLines = !canDeepView
    ? lines.map((l) => ({ ...l, constraint_note: l.constraint_note ? 'Managed internally' : null }))
    : lines;

  res.json({ sites, lines: safeLines, workOrders, defects: pareto, canDeepView });
});

// ---------- Module C: Quality Management & Compliance ----------
app.get('/api/quality', requireAuth, requireModule('quality'), (req, res) => {
  const cf = customerFilter(req.user);
  const certifications = db.prepare(`
    SELECT c.*, s.name as site_name FROM certifications c
    JOIN sites s ON c.site_id = s.id
    ORDER BY c.expiry_date ASC
  `).all();
  const ncrs = db.prepare(`SELECT * FROM ncrs WHERE ${cf.sql} ORDER BY created_at DESC`).all(...cf.params);
  const spcMetrics = db.prepare('SELECT * FROM spc_metrics ORDER BY characteristic, subgroup').all();
  const audits = db.prepare(`
    SELECT a.*, s.name as site_name FROM audits a
    JOIN sites s ON a.site_id = s.id
    ORDER BY a.scheduled_date ASC
  `).all();
  res.json({ certifications, ncrs, spcMetrics, audits });
});

app.post('/api/ncrs', requireAuth, requireCapability('ncr:create'), (req, res) => {
  const { project_id, site_id, title, severity, defect_summary, containment, rca_5why, fishbone_factor } = req.body;
  const proj = project_id ? db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) : null;
  const custId = req.user.user_type === 'customer'
    ? req.user.customer_account_id
    : (proj?.customer_account_id || req.body.customer_account_id || 'CUST-APEX');
  const id = `NCR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const ncrNumber = `NCR-2026-${Math.floor(200 + Math.random() * 799)}`;
  db.prepare(`
    INSERT INTO ncrs (id, ncr_number, project_id, customer_account_id, site_id, title, severity, status, owner, defect_summary, containment, rca_5why, fishbone_factor, eight_d_step, capa_action, effectiveness_verified, escaped_defect, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,?)
  `).run(id, ncrNumber, project_id || null, custId, site_id || 'SITE-AUS', title, severity || 'Major', 'Open', req.user.name, defect_summary || '', containment || 'Pending containment', rca_5why || '', fishbone_factor || 'Process', 'D2 — Problem Description', '', new Date().toISOString().slice(0, 10));
  addNotification(custId, 'Quality Issue', severity === 'Critical' ? 'critical' : 'warning', `${ncrNumber} Logged`, title, ncrNumber);
  logAudit(req.user, 'NCR', ncrNumber, 'Created', `${severity} NCR: ${title}`, custId);
  res.status(201).json(db.prepare('SELECT * FROM ncrs WHERE id = ?').get(id));
});

app.patch('/api/ncrs/:id', requireAuth, requireCapability('ncr:close'), (req, res) => {
  const ncr = db.prepare('SELECT * FROM ncrs WHERE id = ?').get(req.params.id);
  if (!ncr) return res.status(404).json({ error: 'NCR not found' });
  if (req.user.user_type === 'customer' && ncr.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const { status, eight_d_step, capa_action, effectiveness_verified } = req.body;
  db.prepare(`
    UPDATE ncrs SET status = ?, eight_d_step = ?, capa_action = ?, effectiveness_verified = ? WHERE id = ?
  `).run(
    status ?? ncr.status,
    eight_d_step ?? ncr.eight_d_step,
    capa_action ?? ncr.capa_action,
    effectiveness_verified !== undefined ? (effectiveness_verified ? 1 : 0) : ncr.effectiveness_verified,
    ncr.id
  );
  logAudit(req.user, 'NCR', ncr.ncr_number, 'Updated', `Status: ${status ?? ncr.status}, 8D: ${eight_d_step ?? ncr.eight_d_step}`, ncr.customer_account_id);
  res.json(db.prepare('SELECT * FROM ncrs WHERE id = ?').get(ncr.id));
});

// ---------- Module D: Supply Chain & Materials Visibility ----------
app.get('/api/supply-chain', requireAuth, requireModule('supply-chain'), (req, res) => {
  const cf = customerFilter(req.user);
  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY score DESC').all();
  const purchaseOrders = db.prepare(`
    SELECT po.*, s.name as supplier_name, s.avg_lead_days
    FROM purchase_orders po
    JOIN suppliers s ON po.supplier_id = s.id
    WHERE ${customerFilter(req.user, 'po.customer_account_id').sql}
    ORDER BY po.eta_date ASC
  `).all(...cf.params);
  const inventory = db.prepare(`
    SELECT i.*, s.name as site_name FROM inventory_items i
    JOIN sites s ON i.site_id = s.id
    WHERE ${customerFilter(req.user, 'i.customer_account_id').sql}
    ORDER BY i.part_number
  `).all(...cf.params);
  const shipments = db.prepare(`SELECT * FROM shipments WHERE ${cf.sql} ORDER BY eta_date ASC`).all(...cf.params);
  const forecasts = db.prepare(`SELECT * FROM forecasts WHERE ${cf.sql} ORDER BY period, part_number`).all(...cf.params);
  const bomObsolescence = db.prepare(`SELECT * FROM bom_items WHERE ${cf.sql} ORDER BY lifecycle_status DESC`).all(...cf.params);

  res.json({ suppliers, purchaseOrders, inventory, shipments, forecasts, bomObsolescence });
});

app.post('/api/forecasts', requireAuth, requireCapability('forecast:submit'), (req, res) => {
  const { part_number, period, customer_qty } = req.body;
  const custId = req.user.user_type === 'customer' ? req.user.customer_account_id : (req.body.customer_account_id || 'CUST-APEX');
  const qty = Number(customer_qty) || 0;
  const id = `FC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const mrpQty = Math.round(qty * 0.98);
  const commit = Math.min(qty, 500);
  db.prepare(`
    INSERT INTO forecasts (id, customer_account_id, part_number, period, customer_qty, mrp_qty, capacity_commit, actual_qty, status)
    VALUES (?,?,?,?,?,?,?,0,?)
  `).run(id, custId, part_number, period, qty, mrpQty, commit, qty > 500 ? 'Capacity Review' : 'Aligned');
  logAudit(req.user, 'Forecast', id, 'Submitted', `${part_number} ${period}: ${qty} units`, custId);
  res.status(201).json(db.prepare('SELECT * FROM forecasts WHERE id = ?').get(id));
});

// ---------- Module E: After-Sales Service ----------
app.get('/api/after-sales', requireAuth, requireModule('after-sales'), (req, res) => {
  const cf = customerFilter(req.user);
  const rmas = db.prepare(`SELECT * FROM rmas WHERE ${cf.sql} ORDER BY created_at DESC`).all(...cf.params);
  const repairCases = db.prepare(`SELECT * FROM repair_cases WHERE ${cf.sql} ORDER BY updated_at DESC`).all(...cf.params);
  const warrantyClaims = db.prepare(`SELECT * FROM warranty_claims WHERE ${cf.sql} ORDER BY created_at DESC`).all(...cf.params);
  const spareParts = db.prepare('SELECT * FROM spare_parts ORDER BY part_number').all();
  const sparePartOrders = db.prepare(`SELECT * FROM spare_part_orders WHERE ${cf.sql} ORDER BY created_at DESC`).all(...cf.params);
  const eolNotices = db.prepare(`SELECT * FROM eol_notices WHERE (${cf.sql} OR customer_account_id IS NULL) ORDER BY eol_date ASC`).all(...cf.params);
  res.json({ rmas, repairCases, warrantyClaims, spareParts, sparePartOrders, eolNotices });
});

app.post('/api/rmas', requireAuth, requireCapability('rma:create'), (req, res) => {
  const { part_number, serial_number, qty, reason_code, description, project_id } = req.body;
  const custId = req.user.user_type === 'customer' ? req.user.customer_account_id : (req.body.customer_account_id || 'CUST-APEX');
  const id = `RMA-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const rmaNumber = `RMA-2026-${Math.floor(400 + Math.random() * 599)}`;
  db.prepare(`
    INSERT INTO rmas (id, rma_number, customer_account_id, project_id, part_number, serial_number, qty, reason_code, triage_status, tracking_number, description, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, rmaNumber, custId, project_id || null, part_number, serial_number || 'SN-PENDING', Number(qty) || 1, reason_code || 'Functional Failure', 'Triage Pending', 'LABEL-ISSUED', description || '', new Date().toISOString().slice(0, 10));
  addNotification(custId, 'RMA Created', 'info', `${rmaNumber} Submitted`, `${part_number} — ${reason_code}`, rmaNumber);
  logAudit(req.user, 'RMA', rmaNumber, 'Created', `Intake for ${part_number} (${reason_code})`, custId);
  res.status(201).json(db.prepare('SELECT * FROM rmas WHERE id = ?').get(id));
});

app.post('/api/spare-part-orders', requireAuth, requireCapability('spares:order'), (req, res) => {
  const { part_number, qty } = req.body;
  const part = db.prepare('SELECT * FROM spare_parts WHERE part_number = ?').get(part_number);
  if (!part) return res.status(404).json({ error: 'Spare part not found' });
  const orderQty = Math.max(1, Number(qty) || 1);
  const custId = req.user.user_type === 'customer' ? req.user.customer_account_id : (req.body.customer_account_id || 'CUST-APEX');
  const id = `SPO-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const orderNumber = `SPO-2026-${Math.floor(100 + Math.random() * 899)}`;
  const eta = new Date(Date.now() + part.lead_time_days * 86400000).toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO spare_part_orders (id, order_number, customer_account_id, part_number, qty, total_price, status, eta_date, created_at)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(id, orderNumber, custId, part.part_number, orderQty, +(part.unit_price * orderQty).toFixed(2), 'Confirmed', eta, new Date().toISOString().slice(0, 10));
  db.prepare('UPDATE spare_parts SET stock_qty = MAX(0, stock_qty - ?) WHERE id = ?').run(orderQty, part.id);
  logAudit(req.user, 'SparePartOrder', orderNumber, 'Ordered', `${orderQty}x ${part.part_number}`, custId);
  res.status(201).json(db.prepare('SELECT * FROM spare_part_orders WHERE id = ?').get(id));
});

app.patch('/api/repair-cases/:id', requireAuth, requireCapability('repair:approve_quote'), (req, res) => {
  const rc = db.prepare('SELECT * FROM repair_cases WHERE id = ?').get(req.params.id);
  if (!rc) return res.status(404).json({ error: 'Repair case not found' });
  if (req.user.user_type === 'customer' && rc.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const { quote_status, status } = req.body;
  db.prepare('UPDATE repair_cases SET quote_status = ?, status = ?, updated_at = ? WHERE id = ?')
    .run(quote_status ?? rc.quote_status, status ?? rc.status, new Date().toISOString(), rc.id);
  logAudit(req.user, 'RepairCase', rc.case_number, 'Updated', `Quote: ${quote_status ?? rc.quote_status}`, rc.customer_account_id);
  res.json(db.prepare('SELECT * FROM repair_cases WHERE id = ?').get(rc.id));
});

// ---------- Module F: Collaboration, Documents & Knowledge ----------
app.get('/api/collaboration', requireAuth, requireModule('collaboration'), (req, res) => {
  const cf = customerFilter(req.user);
  const canViewInternalDocs = hasCapability(req.user, 'internal_docs:view');
  const documents = db.prepare(`
    SELECT * FROM documents
    WHERE (${cf.sql} OR customer_account_id IS NULL)
    ${!canViewInternalDocs ? 'AND customer_visible = 1' : ''}
    ORDER BY updated_at DESC
  `).all(...cf.params);
  const annotations = db.prepare('SELECT * FROM document_annotations ORDER BY created_at DESC').all();
  const threads = db.prepare(`SELECT * FROM threads WHERE (${cf.sql} OR customer_account_id IS NULL) ORDER BY updated_at DESC`).all(...cf.params);
  const messages = db.prepare('SELECT * FROM thread_messages ORDER BY created_at ASC').all();
  const kb = db.prepare('SELECT * FROM knowledge_articles ORDER BY category, title').all();
  const bomItems = db.prepare(`SELECT * FROM bom_items WHERE ${cf.sql} ORDER BY part_number`).all(...cf.params);
  res.json({ documents, annotations, threads, messages, knowledgeArticles: kb, bomItems });
});

app.post('/api/threads', requireAuth, requireCapability('threads:post'), (req, res) => {
  const { subject, project_id, category, body, attachment_name } = req.body;
  const proj = project_id ? db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) : null;
  const custId = req.user.user_type === 'customer' ? req.user.customer_account_id : (proj?.customer_account_id || null);
  const id = `TH-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO threads (id, project_id, customer_account_id, subject, category, created_by, status, updated_at) VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, project_id || null, custId, subject, category || 'General', req.user.name, 'Open', now);
  if (body) {
    db.prepare(`INSERT INTO thread_messages (id, thread_id, author, role, body, attachment_name, created_at) VALUES (?,?,?,?,?,?,?)`)
      .run(`MSG-${crypto.randomUUID().slice(0, 6)}`, id, req.user.name, req.user.role, body, attachment_name || null, now);
  }
  logAudit(req.user, 'Thread', id, 'Created', subject, custId);
  res.status(201).json(db.prepare('SELECT * FROM threads WHERE id = ?').get(id));
});

app.post('/api/threads/:id/messages', requireAuth, requireCapability('threads:post'), (req, res) => {
  const th = db.prepare('SELECT * FROM threads WHERE id = ?').get(req.params.id);
  if (!th) return res.status(404).json({ error: 'Thread not found' });
  if (req.user.user_type === 'customer' && th.customer_account_id && th.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const now = new Date().toISOString();
  const msgId = `MSG-${crypto.randomUUID().slice(0, 6)}`;
  db.prepare(`INSERT INTO thread_messages (id, thread_id, author, role, body, attachment_name, created_at) VALUES (?,?,?,?,?,?,?)`)
    .run(msgId, th.id, req.user.name, req.user.role, req.body.body, req.body.attachment_name || null, now);
  db.prepare('UPDATE threads SET updated_at = ? WHERE id = ?').run(now, th.id);
  res.status(201).json(db.prepare('SELECT * FROM thread_messages WHERE id = ?').get(msgId));
});

app.post('/api/documents/:id/annotations', requireAuth, requireCapability('docs:annotate'), (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (req.user.user_type === 'customer' && doc.customer_account_id && doc.customer_account_id !== req.user.customer_account_id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const id = `ANN-${crypto.randomUUID().slice(0, 6)}`;
  db.prepare(`INSERT INTO document_annotations (id, document_id, author, note, section_ref, status, created_at) VALUES (?,?,?,?,?,'Open',?)`)
    .run(id, doc.id, req.user.name, req.body.note, req.body.section_ref || 'General', new Date().toISOString().slice(0, 10));
  logAudit(req.user, 'Document', doc.doc_number, 'Annotation Added', req.body.note, doc.customer_account_id);
  res.status(201).json(db.prepare('SELECT * FROM document_annotations WHERE id = ?').get(id));
});

// ---------- Global Search (Role & Customer Segregated) ----------
app.get('/api/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ results: [] });
  const like = `%${q}%`;
  const cf = customerFilter(req.user);
  const canViewInternalDocs = hasCapability(req.user, 'internal_docs:view');

  const results = [];
  if (hasModule(req.user, 'programs')) {
    db.prepare(`SELECT id, code, name, stage, health FROM projects WHERE ${cf.sql} AND (lower(name) LIKE ? OR lower(code) LIKE ?)`).all(...cf.params, like, like)
      .forEach((r) => results.push({ type: 'Project', id: r.code, title: r.name, meta: `${r.stage} · ${r.health}`, module: 'programs' }));
    db.prepare(`SELECT eco_number, title, status FROM ecos WHERE ${cf.sql} AND (lower(title) LIKE ? OR lower(eco_number) LIKE ?)`).all(...cf.params, like, like)
      .forEach((r) => results.push({ type: 'ECO/ECR', id: r.eco_number, title: r.title, meta: r.status, module: 'programs' }));
  }
  if (hasModule(req.user, 'collaboration')) {
    db.prepare(`SELECT doc_number, title, category, revision FROM documents WHERE (${cf.sql} OR customer_account_id IS NULL) ${!canViewInternalDocs ? 'AND customer_visible = 1' : ''} AND (lower(title) LIKE ? OR lower(doc_number) LIKE ?)`).all(...cf.params, like, like)
      .forEach((r) => results.push({ type: 'Document', id: r.doc_number, title: r.title, meta: `${r.category} · ${r.revision}`, module: 'collaboration' }));
  }
  if (hasModule(req.user, 'quality')) {
    db.prepare(`SELECT ncr_number, title, severity, status FROM ncrs WHERE ${cf.sql} AND (lower(title) LIKE ? OR lower(ncr_number) LIKE ?)`).all(...cf.params, like, like)
      .forEach((r) => results.push({ type: 'NCR/CAPA', id: r.ncr_number, title: r.title, meta: `${r.severity} · ${r.status}`, module: 'quality' }));
  }
  if (hasModule(req.user, 'supply-chain') || hasModule(req.user, 'programs')) {
    db.prepare(`SELECT part_number, description, lifecycle_status, stock_qty FROM bom_items WHERE ${cf.sql} AND (lower(part_number) LIKE ? OR lower(description) LIKE ?)`).all(...cf.params, like, like)
      .forEach((r) => results.push({ type: 'Part / BOM', id: r.part_number, title: r.description, meta: `${r.lifecycle_status} · Stock ${r.stock_qty}`, module: hasModule(req.user, 'supply-chain') ? 'supply-chain' : 'programs' }));
  }
  if (hasModule(req.user, 'after-sales')) {
    db.prepare(`SELECT rma_number, part_number, reason_code, triage_status FROM rmas WHERE ${cf.sql} AND (lower(rma_number) LIKE ? OR lower(part_number) LIKE ? OR lower(reason_code) LIKE ?)`).all(...cf.params, like, like, like)
      .forEach((r) => results.push({ type: 'RMA', id: r.rma_number, title: `${r.part_number} — ${r.reason_code}`, meta: r.triage_status, module: 'after-sales' }));
  }

  res.json({ results });
});

// ---------- Notifications ----------
app.get('/api/notifications', requireAuth, (req, res) => {
  const cf = customerFilter(req.user);
  const items = db.prepare(`
    SELECT * FROM notifications
    WHERE (${cf.sql} OR customer_account_id IS NULL)
    ORDER BY created_at DESC LIMIT 30
  `).all(...cf.params);
  res.json(items);
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  const cf = customerFilter(req.user);
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE (${cf.sql} OR customer_account_id IS NULL)`).run(...cf.params);
  res.json({ ok: true });
});

// ---------- Integrations, Audit & Saved Views ----------
app.get('/api/integrations', requireAuth, requireModule('analytics'), (req, res) => {
  res.json(db.prepare('SELECT * FROM integrations ORDER BY category').all());
});

app.post('/api/integrations/:id/sync', requireAuth, requireCapability('integrations:sync'), (req, res) => {
  const intg = db.prepare('SELECT * FROM integrations WHERE id = ?').get(req.params.id);
  if (!intg) return res.status(404).json({ error: 'Integration not found' });
  const now = new Date().toISOString();
  const added = Math.floor(10 + Math.random() * 140);
  db.prepare(`UPDATE integrations SET status = 'Connected', last_sync = ?, records_synced = records_synced + ?, latency_ms = ? WHERE id = ?`)
    .run(now, added, Math.floor(45 + Math.random() * 180), intg.id);
  logAudit(req.user, 'Integration', intg.id, 'Manual Sync', `Synced ${added} delta records from ${intg.system_name}`);
  res.json(db.prepare('SELECT * FROM integrations WHERE id = ?').get(intg.id));
});

app.get('/api/audit-logs', requireAuth, requireModule('analytics'), (req, res) => {
  const cf = customerFilter(req.user);
  const logs = db.prepare(`SELECT * FROM audit_logs WHERE (${cf.sql} OR customer_account_id IS NULL) ORDER BY created_at DESC LIMIT 60`).all(...cf.params);
  res.json(logs);
});

app.get('/api/saved-views', requireAuth, requireModule('analytics'), (req, res) => {
  const views = db.prepare('SELECT * FROM saved_views ORDER BY created_at DESC').all();
  res.json(views);
});

app.post('/api/saved-views', requireAuth, requireCapability('views:save'), (req, res) => {
  const { name, module, filters } = req.body;
  const id = `SV-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const shareToken = `share-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare('INSERT INTO saved_views (id, user_id, name, module, filters_json, share_token, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id, req.user.id, name, module, JSON.stringify(filters || {}), shareToken, new Date().toISOString().slice(0, 10));
  res.status(201).json(db.prepare('SELECT * FROM saved_views WHERE id = ?').get(id));
});

// ---------- Exports & Bulk Download Packages ----------
app.get('/api/export/:type', requireAuth, requireCapability('exports:download'), (req, res) => {
  const cf = customerFilter(req.user);
  const canViewInternalDocs = hasCapability(req.user, 'internal_docs:view');
  const type = req.params.type;
  const format = req.query.format || 'csv';

  let rows = [];
  if (type === 'projects') rows = db.prepare(`SELECT code, name, stage, health, owner, progress_pct, target_date, risk_flag FROM projects WHERE ${cf.sql}`).all(...cf.params);
  else if (type === 'ncrs') rows = db.prepare(`SELECT ncr_number, title, severity, status, eight_d_step, owner, created_at FROM ncrs WHERE ${cf.sql}`).all(...cf.params);
  else if (type === 'inventory') rows = db.prepare(`SELECT part_number, description, location_bin, global_stock, allocated_qty, available_qty, lifecycle_status FROM inventory_items WHERE ${cf.sql}`).all(...cf.params);
  else if (type === 'rmas') rows = db.prepare(`SELECT rma_number, part_number, reason_code, triage_status, tracking_number, created_at FROM rmas WHERE ${cf.sql}`).all(...cf.params);
  else if (type === 'audit-bundle') {
    const bundle = {
      package_name: 'Nexgile-FactoryIQ Audit & Compliance Bundle',
      generated_at: new Date().toISOString(),
      generated_by: `${req.user.name} (${req.user.role})`,
      scope: req.user.customer_name,
      certifications: db.prepare('SELECT * FROM certifications').all(),
      audits: db.prepare('SELECT * FROM audits').all(),
      ncrs: db.prepare(`SELECT * FROM ncrs WHERE ${cf.sql}`).all(...cf.params),
      documents: db.prepare(`SELECT * FROM documents WHERE (${cf.sql} OR customer_account_id IS NULL) ${!canViewInternalDocs ? 'AND customer_visible = 1' : ''}`).all(...cf.params),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="factoryiq-audit-compliance-bundle.json"');
    return res.json(bundle);
  } else if (type === 'evidence-pack') {
    const pack = {
      package_name: 'Nexgile-FactoryIQ Project Evidence Pack (FAI/PPAP & Test)',
      generated_at: new Date().toISOString(),
      generated_by: `${req.user.name} (${req.user.role})`,
      projects: db.prepare(`SELECT * FROM projects WHERE ${cf.sql}`).all(...cf.params),
      stage_gates: db.prepare('SELECT * FROM stage_gates').all(),
      ecos: db.prepare(`SELECT * FROM ecos WHERE ${cf.sql}`).all(...cf.params),
      documents: db.prepare(`SELECT * FROM documents WHERE (${cf.sql} OR customer_account_id IS NULL) ${!canViewInternalDocs ? 'AND customer_visible = 1' : ''}`).all(...cf.params),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="factoryiq-project-evidence-pack.json"');
    return res.json(pack);
  } else {
    return res.status(400).json({ error: 'Unknown export type' });
  }

  if (format === 'json') {
    return res.json(rows);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="factoryiq-${type}.csv"`);
  res.send(toCSV(rows));
});

const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Nexgile-FactoryIQ API listening on http://localhost:${PORT}`);
});
