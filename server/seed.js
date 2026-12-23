const { db, initSchema } = require('./db');
const { hashPassword } = require('./auth');

function seed(force = false) {
  initSchema();

  const existing = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (existing.c > 0 && !force) {
    return;
  }

  const tables = [
    'thread_messages', 'threads', 'document_annotations', 'documents', 'milestones',
    'stage_gates', 'work_orders', 'bom_items', 'ecos', 'repair_cases', 'rmas',
    'warranty_claims', 'spare_part_orders', 'spare_parts', 'eol_notices',
    'purchase_orders', 'suppliers', 'inventory_items', 'shipments', 'forecasts',
    'ncrs', 'spc_metrics', 'audits', 'certifications', 'defect_records',
    'production_lines', 'projects', 'programs', 'users', 'sites',
    'customer_accounts', 'knowledge_articles', 'notifications', 'saved_views',
    'audit_logs', 'integrations'
  ];
  for (const t of tables) {
    db.exec(`DELETE FROM ${t};`);
  }

  const now = '2026-12-23T09:00:00Z';

  // Customer Accounts
  const insertCust = db.prepare(`INSERT INTO customer_accounts (id, name, industry, tier, account_owner, sla_response_hrs) VALUES (?,?,?,?,?,?)`);
  insertCust.run('CUST-APEX', 'Apex Aerospace Systems', 'Aerospace & Defense', 'Tier 1 Strategic', 'Elena Vance', 2);
  insertCust.run('CUST-MED', 'MedTech Diagnostics Inc.', 'Medical Devices', 'Tier 1 Strategic', 'Marcus Chen', 4);
  insertCust.run('CUST-VOLT', 'VoltDrive Mobility', 'EV & Power Electronics', 'Growth Partner', 'Priya Nair', 8);

  // Sites
  const insertSite = db.prepare(`INSERT INTO sites (id, name, region, country, certifications, utilization_pct, status) VALUES (?,?,?,?,?,?,?)`);
  insertSite.run('SITE-AUS', 'Austin Precision Plant', 'North America', 'USA', 'AS9100D, ISO 9001, NADCAP', 86, 'Operational');
  insertSite.run('SITE-PEN', 'Penang SMT Campus', 'APAC', 'Malaysia', 'IATF 16949, ISO 13485, ISO 14001', 91, 'High Load');
  insertSite.run('SITE-MUN', 'Munich Reliability Hub', 'EMEA', 'Germany', 'EN 9100, IRIS, ISO 13485', 74, 'Operational');

  // Users — All 11 Roles from Section 2 with distinct role-based credentials
  const DEMO_CREDENTIALS = [
    ['USR-INT-CS', 'Elena Vance', 'elena.vance@nexgile.com', 'NexCS#2026', 'internal', 'Internal: Customer Success / Account Team', 'VP Customer Success', null],
    ['USR-INT-PLAN', 'Marcus Chen', 'marcus.chen@nexgile.com', 'NexPlan#2026', 'internal', 'Internal: Production Planning', 'Director of Production Planning', null],
    ['USR-INT-OPS', 'Carlos Mendez', 'carlos.mendez@nexgile.com', 'NexOps#2026', 'internal', 'Internal: Manufacturing Ops', 'Plant Operations Lead', null],
    ['USR-INT-QE', 'Dr. Anya Patel', 'anya.patel@nexgile.com', 'NexQE#2026', 'internal', 'Internal: Quality Engineering', 'Principal Quality Engineer', null],
    ['USR-INT-SC', 'David Kowalski', 'david.k@nexgile.com', 'NexSC#2026', 'internal', 'Internal: Logistics / Supply Chain', 'Global Materials Lead', null],
    ['USR-INT-SVC', 'Priya Nair', 'priya.nair@nexgile.com', 'NexSvc#2026', 'internal', 'Internal: Service / Repair', 'After-Sales Repair Manager', null],
    ['USR-CUST-PM', 'Sarah Jenkins', 'sarah.jenkins@apexaero.com', 'ApexPM#2026', 'customer', 'Customer: Program / Project Management', 'Director of NPI Programs', 'CUST-APEX'],
    ['USR-CUST-SC', 'David Park', 'david.park@apexaero.com', 'ApexSC#2026', 'customer', 'Customer: Supply Chain / Procurement', 'Strategic Procurement Lead', 'CUST-APEX'],
    ['USR-CUST-QE', 'Liam O’Connor', 'liam.oconnor@medtechdiag.com', 'MedQual#2026', 'customer', 'Customer: Quality / Compliance', 'VP Supplier Quality', 'CUST-MED'],
    ['USR-CUST-ENG', 'Maya Lin', 'maya.lin@voltdrive.io', 'VoltEng#2026', 'customer', 'Customer: Engineering', 'Hardware Lead', 'CUST-VOLT'],
    ['USR-CUST-SVC', 'Alex Rivera', 'alex.rivera@voltdrive.io', 'VoltSvc#2026', 'customer', 'Customer: After-Sales / Service', 'Field Service Manager', 'CUST-VOLT'],
  ];

  const insertUser = db.prepare(`INSERT INTO users (id, name, email, password_hash, user_type, role, title, customer_account_id) VALUES (?,?,?,?,?,?,?,?)`);
  for (const [id, name, email, rawPass, userType, role, title, custId] of DEMO_CREDENTIALS) {
    insertUser.run(id, name, email, hashPassword(rawPass), userType, role, title, custId);
  }

  // Programs
  const insertProg = db.prepare(`INSERT INTO programs (id, code, name, customer_account_id, health, owner, site_id, phase, on_time_pct, budget_k, summary) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  insertProg.run('PRG-01', 'APX-2026', 'Avionics Flight Controller Gen-4', 'CUST-APEX', 'Yellow', 'Elena Vance', 'SITE-AUS', 'NPI → Production', 89, 4200, 'Next-gen redundant flight controller undergoing FAI/PPAP qualification.');
  insertProg.run('PRG-02', 'MED-104', 'Portable Ultrasound Imaging Core', 'CUST-MED', 'Green', 'Marcus Chen', 'SITE-MUN', 'Production', 97, 3150, 'High-reliability medical imaging PCBA and enclosure assembly.');
  insertProg.run('PRG-03', 'VLT-800V', 'SiC Traction Inverter Platform', 'CUST-VOLT', 'Red', 'Priya Nair', 'SITE-PEN', 'NPI', 74, 5800, '800V silicon-carbide inverter experiencing substrate supply constraint.');

  // Projects
  const insertProj = db.prepare(`INSERT INTO projects (id, program_id, customer_account_id, code, name, stage, health, owner, site_id, progress_pct, start_date, target_date, risk_flag, status_note, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertProj.run('PROJ-101', 'PRG-01', 'CUST-APEX', 'APX-FC4-MAIN', 'Main Flight Board Rev C', 'NPI', 'Yellow', 'Sarah Jenkins', 'SITE-AUS', 78, '2026-08-01', '2027-01-20', 'Delivery Risk', 'Thermal cycling test passed; awaiting ECO-402 sign-off for conformal coat.', now);
  insertProj.run('PROJ-102', 'PRG-01', 'CUST-APEX', 'APX-FC4-PWR', 'Redundant Power Module', 'Production', 'Green', 'Elena Vance', 'SITE-AUS', 94, '2026-05-15', '2026-12-30', null, 'Full-rate production active on Line A2; 99.1% first-pass yield.', now);
  insertProj.run('PROJ-201', 'PRG-02', 'CUST-MED', 'MED-US-DSP', 'DSP Beamformer Assembly', 'Production', 'Green', 'Marcus Chen', 'SITE-MUN', 96, '2026-03-01', '2027-03-15', null, 'Steady output meeting weekly hospital OEM pull schedule.', now);
  insertProj.run('PROJ-202', 'PRG-02', 'CUST-MED', 'MED-US-ENC', 'Sterile Medical Enclosure', 'R&D', 'Green', 'Liam O’Connor', 'SITE-MUN', 62, '2026-10-01', '2027-04-30', null, 'Biocompatibility mold iteration #2 in validation.', now);
  insertProj.run('PROJ-301', 'PRG-03', 'CUST-VOLT', 'VLT-INV-PWR', 'SiC Gate Driver & Power Stage', 'NPI', 'Red', 'Maya Lin', 'SITE-PEN', 58, '2026-07-10', '2027-02-10', 'Supply Disruption', '12-day delay on SiC MOSFET wafer lot from Supplier S-03; dual-source active.', now);

  // Milestones (Gantt-style)
  const insertMs = db.prepare(`INSERT INTO milestones (id, project_id, name, owner, planned_start, planned_end, actual_end, status, dependency, critical_path, delay_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  insertMs.run('MS-1', 'PROJ-101', 'Schematic & Layout Freeze', 'R. Mehta', '2026-08-01', '2026-09-05', '2026-09-04', 'Completed', null, 1, null);
  insertMs.run('MS-2', 'PROJ-101', 'EVT Prototype Build (25 units)', 'J. Brooks', '2026-09-06', '2026-10-15', '2026-10-19', 'Completed', 'MS-1', 1, 'Connector lead time +4d');
  insertMs.run('MS-3', 'PROJ-101', 'DVT Environmental & Thermal Test', 'A. Patel', '2026-10-20', '2026-12-05', '2026-12-10', 'Completed', 'MS-2', 1, 'Chamber re-calibration');
  insertMs.run('MS-4', 'PROJ-101', 'FAI / PPAP Package Sign-Off', 'S. Jenkins', '2026-12-06', '2027-01-05', null, 'At Risk', 'MS-3', 1, 'Pending ECO-402 coating spec');
  insertMs.run('MS-5', 'PROJ-101', 'PVT Pilot Ramp (150 units)', 'M. Chen', '2027-01-06', '2027-01-20', null, 'Pending', 'MS-4', 1, null);
  insertMs.run('MS-6', 'PROJ-201', 'ISO 13485 Process Validation', 'A. Patel', '2026-03-01', '2026-05-10', '2026-05-08', 'Completed', null, 1, null);
  insertMs.run('MS-7', 'PROJ-201', 'Q4 Delivery Wave (1,200 units)', 'M. Chen', '2026-10-01', '2026-12-28', null, 'In Progress', 'MS-6', 0, null);
  insertMs.run('MS-8', 'PROJ-301', 'Gate Driver EVT Bring-up', 'M. Lin', '2026-07-10', '2026-09-15', '2026-09-22', 'Completed', null, 1, 'PCB impedance retune');
  insertMs.run('MS-9', 'PROJ-301', 'SiC Power Module Reliability', 'D. Kowalski', '2026-09-23', '2026-12-15', null, 'Delayed', 'MS-8', 1, 'Substrate shortage (Supplier S-03)');
  insertMs.run('MS-10', 'PROJ-301', 'Automotive PPAP Level 3', 'M. Lin', '2026-12-16', '2027-02-10', null, 'At Risk', 'MS-9', 1, 'Blocked by MS-9');

  // Stage Gates
  const insertGate = db.prepare(`INSERT INTO stage_gates (id, project_id, gate_name, status, requirements_pct, design_review_status, prototype_iter, qualification_status, approver, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insertGate.run('SG-1', 'PROJ-101', 'Gate 1: Architecture & Req Freeze', 'Approved', 100, 'Signed Off', 1, 'Complete', 'Sarah Jenkins', '2026-09-04');
  insertGate.run('SG-2', 'PROJ-101', 'Gate 2: EVT Design Review', 'Approved', 100, 'Signed Off', 2, 'Complete', 'Elena Vance', '2026-10-19');
  insertGate.run('SG-3', 'PROJ-101', 'Gate 3: DVT / FAI Readiness', 'In Review', 91, 'Conditional', 3, 'In Progress', 'Dr. Anya Patel', '2026-12-22');
  insertGate.run('SG-4', 'PROJ-202', 'Gate 1: Concept & Biocompat Spec', 'Approved', 100, 'Signed Off', 2, 'Complete', 'Liam O’Connor', '2026-11-15');
  insertGate.run('SG-5', 'PROJ-301', 'Gate 2: Power Stage DVT', 'Blocked', 72, 'Hold — Part Shortage', 2, 'Pending', 'Maya Lin', '2026-12-20');

  // Work Orders
  const insertWO = db.prepare(`INSERT INTO work_orders (id, wo_number, project_id, customer_account_id, site_id, line_name, shift, build_stage, plan_qty, output_qty, wip_qty, yield_pct, rework_qty, cycle_time_min, throughput_hr, bottleneck_note, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertWO.run('WO-1', 'WO-2026-8841', 'PROJ-101', 'CUST-APEX', 'SITE-AUS', 'SMT-A1', 'Shift 1', 'Conformal Coat', 150, 112, 34, 97.3, 4, 14.2, 22.5, 'Curing oven queue (22 min wait)', 'In Progress', now);
  insertWO.run('WO-2', 'WO-2026-8845', 'PROJ-102', 'CUST-APEX', 'SITE-AUS', 'SMT-A2', 'Shift 1', 'Final ICT & Burn-In', 400, 382, 18, 99.1, 2, 9.8, 36.0, null, 'In Progress', now);
  insertWO.run('WO-3', 'WO-2026-8902', 'PROJ-201', 'CUST-MED', 'SITE-MUN', 'MED-L1', 'Shift 2', 'AOI & X-Ray Inspection', 300, 291, 9, 98.9, 3, 11.4, 28.4, null, 'Completed', now);
  insertWO.run('WO-4', 'WO-2026-8910', 'PROJ-301', 'CUST-VOLT', 'SITE-PEN', 'PWR-P3', 'Shift 1', 'Die Attach & Sintering', 200, 84, 56, 94.2, 11, 24.5, 11.2, 'Shortage of SiC wafer lot #SC-91', 'On Hold', now);
  insertWO.run('WO-5', 'WO-2026-8918', 'PROJ-201', 'CUST-MED', 'SITE-MUN', 'MED-L2', 'Shift 1', 'Box Build & Hi-Pot', 250, 185, 65, 99.4, 1, 13.0, 24.0, null, 'In Progress', now);

  // Production Lines
  const insertLine = db.prepare(`INSERT INTO production_lines (id, site_id, name, technology, capacity_pct, changeover_hrs, wip_units, yield_pct, oee_pct, constraint_note, transfer_status, active_project, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertLine.run('LN-1', 'SITE-AUS', 'SMT-A1', 'High-Speed SMT + Selective Wave', 88, 1.5, 145, 97.8, 84.2, 'Curing oven throughput', 'None', 'APX-FC4-MAIN', 'Running');
  insertLine.run('LN-2', 'SITE-AUS', 'SMT-A2', 'Avionics Clean SMT', 82, 1.2, 92, 99.1, 88.6, null, 'Ready for dual-run', 'APX-FC4-PWR', 'Running');
  insertLine.run('LN-3', 'SITE-PEN', 'PWR-P3', 'SiC Sintering & Power Module', 95, 3.0, 210, 94.2, 71.5, 'Substrate allocation cap', 'Transferring 20% to Munich', 'VLT-INV-PWR', 'Constrained');
  insertLine.run('LN-4', 'SITE-PEN', 'SMT-P1', 'EV Control Board Line', 76, 1.0, 160, 98.4, 86.1, null, 'None', 'VLT-BMS-GEN2', 'Running');
  insertLine.run('LN-5', 'SITE-MUN', 'MED-L1', 'ISO-13485 Medical PCBA', 71, 1.8, 80, 99.0, 89.4, null, 'Accepting overflow', 'MED-US-DSP', 'Running');
  insertLine.run('LN-6', 'SITE-MUN', 'MED-L2', 'Sterile Box Build & Test', 77, 2.0, 110, 99.4, 87.2, null, 'None', 'MED-US-ENC', 'Running');

  // Defect Records (Pareto)
  const insertDef = db.prepare(`INSERT INTO defect_records (id, site_id, line_name, station, inspection_type, defect_mode, count, dppm, recorded_date, customer_account_id) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insertDef.run('DEF-1', 'SITE-AUS', 'SMT-A1', 'AOI-PostReflow', 'AOI', 'Solder Bridge', 42, 310, '2026-12-22', 'CUST-APEX');
  insertDef.run('DEF-2', 'SITE-PEN', 'PWR-P3', 'X-Ray-02', 'X-Ray', 'Voiding > 15%', 38, 490, '2026-12-22', 'CUST-VOLT');
  insertDef.run('DEF-3', 'SITE-AUS', 'SMT-A1', 'Visual-Final', 'Visual', 'Coating Bubble', 24, 180, '2026-12-21', 'CUST-APEX');
  insertDef.run('DEF-4', 'SITE-PEN', 'PWR-P3', 'AOI-01', 'AOI', 'Tombstoning', 19, 145, '2026-12-21', 'CUST-VOLT');
  insertDef.run('DEF-5', 'SITE-MUN', 'MED-L1', 'X-Ray-01', 'X-Ray', 'Insufficient Fill', 12, 85, '2026-12-20', 'CUST-MED');
  insertDef.run('DEF-6', 'SITE-AUS', 'SMT-A2', 'AOI-02', 'AOI', 'Polarity Shift', 7, 52, '2026-12-20', 'CUST-APEX');

  // BOM Items
  const insertBom = db.prepare(`INSERT INTO bom_items (id, project_id, customer_account_id, part_number, description, revision, qty, category, lifecycle_status, stock_qty, required_qty, alternate_part, supplier_name, unit_cost) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertBom.run('BOM-1', 'PROJ-101', 'CUST-APEX', 'MCU-TI-TMS570', 'Dual-Core Lockstep Safety MCU', 'Rev D', 1, 'Semiconductor', 'Active', 420, 150, 'MCU-NXP-MPC57', 'Texas Instruments', 28.50);
  insertBom.run('BOM-2', 'PROJ-101', 'CUST-APEX', 'CON-AMP-38999', 'MIL-DTL-38999 Circular Connector', 'Rev B', 2, 'Interconnect', 'NRND', 65, 300, 'CON-TE-38999H', 'Amphenol Aero', 41.20);
  insertBom.run('BOM-3', 'PROJ-101', 'CUST-APEX', 'REG-LTC-3895', 'High-Voltage Buck Controller', 'Rev C', 2, 'Power', 'Active', 890, 300, 'REG-TI-LM5145', 'Analog Devices', 6.40);
  insertBom.run('BOM-4', 'PROJ-201', 'CUST-MED', 'FPGA-AMD-ARTIX7', 'Artix-7 Imaging DSP FPGA', 'Rev E', 1, 'Semiconductor', 'Active', 540, 250, 'FPGA-LATTICE-CP', 'AMD/Xilinx', 64.00);
  insertBom.run('BOM-5', 'PROJ-301', 'CUST-VOLT', 'SIC-MOS-1200V', '1200V SiC MOSFET Bare Die', 'Rev A', 6, 'Power', 'EOL', 180, 1200, 'SIC-INF-1200G2', 'CreeSemi / Wolfspeed', 19.75);
  insertBom.run('BOM-6', 'PROJ-301', 'CUST-VOLT', 'DRV-ISO-5852', 'Isolated SiC Gate Driver IC', 'Rev B', 6, 'Semiconductor', 'Active', 2100, 1200, 'DRV-INF-1EDI', 'Infineon', 4.85);

  // ECOs
  const insertEco = db.prepare(`INSERT INTO ecos (id, eco_number, project_id, customer_account_id, title, type, revision_from, revision_to, impact_summary, status, owner, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertEco.run('ECO-1', 'ECO-2026-402', 'PROJ-101', 'CUST-APEX', 'Update conformal coat thickness to 50-75µm', 'ECO', 'Rev B', 'Rev C', 'Improves humidity resistance for MIL-STD-810H; adds +1.5 min cure time.', 'Pending Approval', 'R. Mehta', '2026-12-18');
  insertEco.run('ECO-2', 'ECO-2026-389', 'PROJ-201', 'CUST-MED', 'Qualify alternate MLCC dielectric vendor', 'ECO', 'Rev D', 'Rev E', 'Dual-sourcing risk mitigation; zero electrical or form-fit change.', 'Released', 'Dr. Anya Patel', '2026-11-29');
  insertEco.run('ECO-3', 'ECR-2026-511', 'PROJ-301', 'CUST-VOLT', 'Transition SiC MOSFET to Gen-2 package', 'ECR', 'Rev A', 'Rev B', 'Addresses EOL notice on SIC-MOS-1200V; requires thermal pad redesign.', 'In Review', 'Maya Lin', '2026-12-15');

  // Documents
  const insertDoc = db.prepare(`INSERT INTO documents (id, doc_number, title, project_id, customer_account_id, category, revision, baseline, status, compliance_standard, owner, expiry_date, customer_visible, file_type, size_kb, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertDoc.run('DOC-1', 'FAI-APX-401', 'AS9102 First Article Inspection Report', 'PROJ-101', 'CUST-APEX', 'FAI/PPAP', 'Rev 1.2', 'BL-NPI-03', 'In Review', 'AS9100D', 'Dr. Anya Patel', null, 1, 'PDF', 4820, '2026-12-22');
  insertDoc.run('DOC-2', 'DWG-APX-882', 'Main Flight Board Rev C Schematic & Gerber', 'PROJ-101', 'CUST-APEX', 'Engineering Drawing', 'Rev C', 'BL-ENG-04', 'Approved', 'IPC-A-610 Class 3', 'R. Mehta', null, 1, 'ZIP', 12450, '2026-12-10');
  insertDoc.run('DOC-3', 'TP-MED-205', 'Ultrasound DSP Burn-In Test Procedure', 'PROJ-201', 'CUST-MED', 'Test Plan/Result', 'Rev 2.0', 'BL-PROD-01', 'Approved', 'ISO 13485', 'Marcus Chen', null, 1, 'PDF', 2140, '2026-11-28');
  insertDoc.run('DOC-4', 'CERT-PACK-2026', 'Site Audit & NADCAP Special Process Pack', null, 'CUST-APEX', 'Compliance Pack', 'Rev 3.1', 'BL-QMS-26', 'Approved', 'NADCAP', 'Dr. Anya Patel', '2027-02-15', 1, 'PDF', 8910, '2026-12-01');
  insertDoc.run('DOC-5', 'INT-COST-301', 'Internal SiC Yield Margin Analysis', 'PROJ-301', 'CUST-VOLT', 'Internal Financial', 'Rev 1.0', 'Internal', 'Approved', null, 'Elena Vance', null, 0, 'XLSX', 640, '2026-12-20');
  insertDoc.run('DOC-6', 'PPAP-VLT-01', 'Inverter PPAP Level 3 Submission Draft', 'PROJ-301', 'CUST-VOLT', 'FAI/PPAP', 'Rev 0.8', 'BL-NPI-01', 'Draft', 'IATF 16949', 'Maya Lin', null, 1, 'PDF', 6320, '2026-12-19');

  // Annotations
  const insertAnn = db.prepare(`INSERT INTO document_annotations (id, document_id, author, note, section_ref, status, created_at) VALUES (?,?,?,?,?,?,?)`);
  insertAnn.run('ANN-1', 'DOC-1', 'Sarah Jenkins', 'Please attach updated coating thickness coupon photos on Form 3.', 'Form 3 — Section 4.2', 'Open', '2026-12-22');
  insertAnn.run('ANN-2', 'DOC-2', 'Elena Vance', 'Verified MIL-DTL-38999 footprint clearance against Revision B spec.', 'Sheet 7 / J2', 'Resolved', '2026-12-12');

  // Certifications
  const insertCert = db.prepare(`INSERT INTO certifications (id, standard, scope, site_id, cert_number, issuer, issue_date, expiry_date, status, renewal_task) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insertCert.run('CERT-1', 'AS9100D', 'Aerospace Electronics Mfg', 'SITE-AUS', 'AS-9100-US-4421', 'BSI', '2024-03-01', '2027-02-28', 'Expiring Soon', 'Pre-audit checklist due Jan 15');
  insertCert.run('CERT-2', 'NADCAP', 'Conformal Coat & Soldering', 'SITE-AUS', 'NDCP-78219', 'PRI', '2025-05-12', '2027-05-11', 'Valid', 'Scheduled surveillance');
  insertCert.run('CERT-3', 'ISO 13485', 'Medical Device Assembly', 'SITE-MUN', 'ISO13485-DE-902', 'TÜV SÜD', '2024-08-20', '2027-08-19', 'Valid', null);
  insertCert.run('CERT-4', 'IATF 16949', 'Automotive Power Electronics', 'SITE-PEN', 'IATF-MY-33108', 'SGS', '2024-01-15', '2027-01-14', 'Renewal Urgent', 'Management review packet uploaded');
  insertCert.run('CERT-5', 'FDA 21 CFR 820', 'Quality System Registration', 'SITE-MUN', 'FDA-REG-88342', 'US FDA', '2025-10-01', '2027-09-30', 'Valid', null);
  insertCert.run('CERT-6', 'IRIS / ISO 22163', 'Rail & High-Rel Modules', 'SITE-MUN', 'IRIS-EU-1140', 'Bureau Veritas', '2024-11-01', '2027-10-31', 'Valid', null);

  // NCR / CAPA / 8D
  const insertNcr = db.prepare(`INSERT INTO ncrs (id, ncr_number, project_id, customer_account_id, site_id, title, severity, status, owner, defect_summary, containment, rca_5why, fishbone_factor, eight_d_step, capa_action, effectiveness_verified, escaped_defect, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertNcr.run('NCR-1', 'NCR-2026-109', 'PROJ-101', 'CUST-APEX', 'SITE-AUS', 'Intermittent coating bubbles on J2 header', 'Major', 'CAPA Open', 'Dr. Anya Patel', '8 of 112 boards exhibited micro-bubbles after reflow cure.', '100% visual quarantine of Lot #A8841; rework authorized.', '1. Bubble formed → 2. Trapped flux gas → 3. Insufficient wash dwell → 4. Nozzle pressure drop → 5. Missing PM alert', 'Machine', 'D5 — Permanent Corrective Action', 'Install inline pressure transducer & tighten wash nozzle PM to 48 hrs.', 0, 0, '2026-12-19');
  insertNcr.run('NCR-2', 'NCR-2026-112', 'PROJ-301', 'CUST-VOLT', 'SITE-PEN', 'X-Ray solder voiding > 15% on SiC die pad', 'Critical', 'Containment', 'Marcus Chen', '14% of power modules exceeded max voiding spec on PWR-P3.', 'Shipment hold placed on WO-2026-8910.', '1. High voiding → 2. Uneven vacuum soak → 3. Profile drift on zone 3', 'Method', 'D4 — Root Cause Analysis', 'Re-profile vacuum reflow chamber and validate with 10-piece sample.', 0, 1, '2026-12-21');
  insertNcr.run('NCR-3', 'NCR-2026-098', 'PROJ-201', 'CUST-MED', 'SITE-MUN', 'Label barcode contrast below Grade B', 'Minor', 'Closed', 'Dr. Anya Patel', 'Smudged thermal transfer ribbon on 3 sterile packs.', 'Replaced ribbon lot and verified 100% scan rate.', 'Worn printhead pressure spring.', 'Material', 'D8 — Team Closure', 'Switched to approved resin ribbon; added shift start verifier.', 1, 0, '2026-12-05');

  // SPC Metrics
  const insertSpc = db.prepare(`INSERT INTO spc_metrics (id, site_id, characteristic, subgroup, value, cl, ucl, lcl, cp, cpk, ooc) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const spcVals = [50.1, 50.4, 49.8, 50.2, 50.7, 50.3, 49.9, 51.3, 50.5, 50.0, 49.7, 50.4];
  spcVals.forEach((v, i) => {
    insertSpc.run(`SPC-A-${i + 1}`, 'SITE-AUS', 'Coat Thickness (µm)', `SG-${i + 1}`, v, 50.0, 51.1, 48.9, 1.48, 1.39, v > 51.1 || v < 48.9 ? 1 : 0);
  });
  const spcVoid = [8.2, 9.1, 8.7, 10.4, 11.2, 14.8, 15.6, 12.1, 9.8, 9.4, 8.9, 8.5];
  spcVoid.forEach((v, i) => {
    insertSpc.run(`SPC-P-${i + 1}`, 'SITE-PEN', 'SiC Voiding (%)', `SG-${i + 1}`, v, 10.0, 14.5, 5.5, 1.05, 0.88, v > 14.5 ? 1 : 0);
  });

  // Audits
  const insertAudit = db.prepare(`INSERT INTO audits (id, audit_number, site_id, type, standard, scheduled_date, auditor, status, checklist_pct, findings_open, findings_closed, gage_rr_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertAudit.run('AUD-1', 'AUD-2026-041', 'SITE-AUS', 'External Customer Audit', 'AS9100D', '2027-01-12', 'Apex Quality Team', 'Scheduled', 65, 1, 4, 'Gage R&R: 6.2% (Pass)');
  insertAudit.run('AUD-2', 'AUD-2026-044', 'SITE-PEN', 'Certification Renewal', 'IATF 16949', '2027-01-08', 'SGS Lead Auditor', 'In Prep', 82, 2, 7, 'Gage R&R: 11.4% (Review)');
  insertAudit.run('AUD-3', 'AUD-2026-038', 'SITE-MUN', 'Internal QMS Audit', 'ISO 13485', '2026-12-02', 'Dr. Anya Patel', 'Closed', 100, 0, 5, 'Gage R&R: 4.8% (Pass)');

  // Suppliers
  const insertSup = db.prepare(`INSERT INTO suppliers (id, name, category, region, otd_pct, quality_ppm, avg_lead_days, score, tier, risk_level) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insertSup.run('SUP-1', 'Texas Instruments', 'Semiconductors', 'North America', 96.4, 85, 21, 94.2, 'Preferred', 'Low');
  insertSup.run('SUP-2', 'Amphenol Aero', 'Interconnects', 'North America', 91.0, 160, 38, 86.5, 'Approved', 'Medium');
  insertSup.run('SUP-3', 'CreeSemi / Wolfspeed', 'SiC Power', 'Global', 72.5, 410, 64, 68.1, 'Watchlist', 'High');
  insertSup.run('SUP-4', 'Infineon Technologies', 'Power & Drivers', 'EMEA', 94.8, 110, 28, 92.4, 'Preferred', 'Low');
  insertSup.run('SUP-5', 'AMD / Xilinx', 'FPGA / Logic', 'APAC', 93.2, 120, 34, 90.0, 'Preferred', 'Low');

  // Purchase Orders
  const insertPo = db.prepare(`INSERT INTO purchase_orders (id, po_number, supplier_id, customer_account_id, part_number, qty, unit_price, order_date, eta_date, status, incoming_inspection) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  insertPo.run('PO-1', 'PO-88102', 'SUP-1', 'CUST-APEX', 'MCU-TI-TMS570', 500, 28.5, '2026-11-28', '2026-12-27', 'In Transit', 'Pending Arrival');
  insertPo.run('PO-2', 'PO-88115', 'SUP-2', 'CUST-APEX', 'CON-AMP-38999', 400, 41.2, '2026-11-10', '2027-01-09', 'Delayed', 'Awaiting Customs');
  insertPo.run('PO-3', 'PO-88129', 'SUP-3', 'CUST-VOLT', 'SIC-MOS-1200V', 1500, 19.75, '2026-10-15', '2027-01-16', 'Exception', 'Lot Hold / Partial');
  insertPo.run('PO-4', 'PO-88140', 'SUP-5', 'CUST-MED', 'FPGA-AMD-ARTIX7', 350, 64.0, '2026-11-22', '2026-12-29', 'Confirmed', 'Passed Prior Lot');
  insertPo.run('PO-5', 'PO-88154', 'SUP-4', 'CUST-VOLT', 'DRV-ISO-5852', 1800, 4.85, '2026-12-01', '2026-12-26', 'Received', 'Passed IQC');

  // Inventory
  const insertInv = db.prepare(`INSERT INTO inventory_items (id, part_number, description, site_id, location_bin, customer_account_id, global_stock, allocated_qty, available_qty, consignment_qty, min_threshold, max_threshold, lifecycle_status, lot_number) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertInv.run('INV-1', 'MCU-TI-TMS570', 'Dual-Core Lockstep Safety MCU', 'SITE-AUS', 'A1-BIN-04', 'CUST-APEX', 420, 150, 270, 50, 200, 800, 'Active', 'LOT-TI-9921');
  insertInv.run('INV-2', 'CON-AMP-38999', 'MIL-DTL-38999 Circular Connector', 'SITE-AUS', 'A2-BIN-18', 'CUST-APEX', 65, 65, 0, 0, 150, 500, 'NRND', 'LOT-AM-3401');
  insertInv.run('INV-3', 'FPGA-AMD-ARTIX7', 'Artix-7 Imaging DSP FPGA', 'SITE-MUN', 'M1-BIN-09', 'CUST-MED', 540, 250, 290, 100, 200, 700, 'Active', 'LOT-XM-7712');
  insertInv.run('INV-4', 'SIC-MOS-1200V', '1200V SiC MOSFET Bare Die', 'SITE-PEN', 'P3-BIN-01', 'CUST-VOLT', 180, 180, 0, 0, 600, 2000, 'EOL', 'LOT-SC-0091');
  insertInv.run('INV-5', 'DRV-ISO-5852', 'Isolated SiC Gate Driver IC', 'SITE-PEN', 'P1-BIN-12', 'CUST-VOLT', 2100, 1200, 900, 200, 800, 3000, 'Active', 'LOT-IF-4410');

  // Shipments
  const insertShip = db.prepare(`INSERT INTO shipments (id, shipment_number, project_id, customer_account_id, origin_site, destination, carrier, tracking_number, status, customs_milestone, exception_alert, eta_date, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertShip.run('SHP-1', 'SHP-2026-9012', 'PROJ-102', 'CUST-APEX', 'Austin, USA', 'Seattle, USA', 'FedEx Custom Critical', 'FXCC-8834129', 'In Transit', 'Domestic — Cleared', null, '2026-12-24', now);
  insertShip.run('SHP-2', 'SHP-2026-9018', 'PROJ-201', 'CUST-MED', 'Munich, DE', 'Boston, USA', 'DHL Express Freight', 'DHL-44901233', 'Customs Hold', 'US CBP Documentation Review', 'Commercial invoice HS code clarification requested', '2026-12-28', now);
  insertShip.run('SHP-3', 'SHP-2026-9025', 'PROJ-301', 'CUST-VOLT', 'Penang, MY', 'Detroit, USA', 'Maersk Air Cargo', 'MSK-7781201', 'Delayed', 'Origin Export Cleared', 'Flight reroute (+2 days)', '2026-12-30', now);

  // Forecasts
  const insertFc = db.prepare(`INSERT INTO forecasts (id, customer_account_id, part_number, period, customer_qty, mrp_qty, capacity_commit, actual_qty, status) VALUES (?,?,?,?,?,?,?,?,?)`);
  insertFc.run('FC-1', 'CUST-APEX', 'APX-FC4-PWR', '2026-10', 380, 380, 400, 375, 'Aligned');
  insertFc.run('FC-2', 'CUST-APEX', 'APX-FC4-PWR', '2026-11', 420, 410, 420, 418, 'Aligned');
  insertFc.run('FC-3', 'CUST-APEX', 'APX-FC4-PWR', '2026-12', 450, 440, 450, 382, 'In Execution');
  insertFc.run('FC-4', 'CUST-MED', 'MED-US-DSP', '2026-11', 280, 280, 300, 284, 'Aligned');
  insertFc.run('FC-5', 'CUST-MED', 'MED-US-DSP', '2026-12', 310, 300, 320, 291, 'Aligned');
  insertFc.run('FC-6', 'CUST-VOLT', 'VLT-INV-PWR', '2026-12', 400, 260, 240, 84, 'Capacity Gap');

  // RMAs
  const insertRma = db.prepare(`INSERT INTO rmas (id, rma_number, customer_account_id, project_id, part_number, serial_number, qty, reason_code, triage_status, tracking_number, description, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertRma.run('RMA-1', 'RMA-2026-301', 'CUST-APEX', 'PROJ-102', 'APX-FC4-PWR', 'SN-APX-99201', 2, 'No Power Output', 'In Repair', 'UPS-1Z999AA1', 'Unit failed startup self-test after bench integration.', '2026-12-14');
  insertRma.run('RMA-2', 'RMA-2026-304', 'CUST-MED', 'PROJ-201', 'MED-US-DSP', 'SN-MED-41088', 1, 'Image Artifact', 'Triage Complete', 'DHL-8821044', 'Intermittent vertical line noise on channel 4.', '2026-12-18');
  insertRma.run('RMA-3', 'RMA-2026-309', 'CUST-VOLT', 'PROJ-301', 'VLT-INV-PWR', 'SN-VLT-10012', 1, 'Thermal Fault', 'Awaiting Receipt', 'FX-5512900', 'Over-temperature warning during peak load dyno run.', '2026-12-21');

  // Repair Cases
  const insertRep = db.prepare(`INSERT INTO repair_cases (id, case_number, rma_id, customer_account_id, diagnostics, quote_amount, quote_status, repair_actions, final_test_result, outbound_tracking, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  insertRep.run('REP-1', 'RC-501', 'RMA-1', 'CUST-APEX', 'Damaged input TVS diode on rail A due to ESD event.', 680.00, 'Approved', 'Replaced TVS D4, re-coated conformal layer, re-ran burn-in.', 'Pass (24h Burn-in)', 'FX-OUT-9910', 'Ready to Ship', now);
  insertRep.run('REP-2', 'RC-502', 'RMA-2', 'CUST-MED', 'Cold solder joint on BGA pin H12 under X-ray.', 0.00, 'Warranty Covered', 'Reballed & reflowed DSP module.', 'Pending Test', null, 'In Diagnostics', now);

  // Warranty Claims
  const insertWar = db.prepare(`INSERT INTO warranty_claims (id, claim_number, customer_account_id, part_number, serial_number, coverage_status, failure_mode, claim_amount, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  insertWar.run('WAR-1', 'WC-2026-081', 'CUST-MED', 'MED-US-DSP', 'SN-MED-41088', 'Covered (24 mo)', 'Solder Joint Fatigue', 1420.00, 'Approved', '2026-12-18');
  insertWar.run('WAR-2', 'WC-2026-084', 'CUST-APEX', 'APX-FC4-PWR', 'SN-APX-99201', 'Out of Warranty (ESD)', 'External Surge', 680.00, 'Quote Issued', '2026-12-15');

  // Spare Parts & Orders
  const insertSp = db.prepare(`INSERT INTO spare_parts (id, part_number, name, category, stock_qty, unit_price, lead_time_days, cross_ref, status) VALUES (?,?,?,?,?,?,?,?,?)`);
  insertSp.run('SP-1', 'APX-PSU-MOD', 'Redundant Power Module Assembly', 'Module', 24, 1180.00, 3, 'APX-FC4-PWR-R2', 'In Stock');
  insertSp.run('SP-2', 'MED-FAN-KIT', 'Low-Noise Medical Cooling Kit', 'Mechanical', 58, 145.00, 2, 'MED-THERM-V1', 'In Stock');
  insertSp.run('SP-3', 'VLT-GDRV-PCB', 'Gate Driver Replacement Card', 'PCBA', 9, 420.00, 12, 'DRV-CARD-800V', 'Low Stock');
  insertSp.run('SP-4', 'CON-KIT-38999', 'Circular Connector Harness Kit', 'Cable', 32, 95.00, 5, 'AMP-HK-09', 'In Stock');

  const insertSpo = db.prepare(`INSERT INTO spare_part_orders (id, order_number, customer_account_id, part_number, qty, total_price, status, eta_date, created_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  insertSpo.run('SPO-1', 'SPO-2026-41', 'CUST-APEX', 'APX-PSU-MOD', 4, 4720.00, 'Shipped', '2026-12-26', '2026-12-20');
  insertSpo.run('SPO-2', 'SPO-2026-45', 'CUST-MED', 'MED-FAN-KIT', 10, 1450.00, 'Processing', '2026-12-29', '2026-12-22');

  // EOL Notices
  const insertEol = db.prepare(`INSERT INTO eol_notices (id, notice_number, part_number, customer_account_id, affected_project, eol_date, ltb_deadline, storage_qty, redesign_status, migration_plan, status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  insertEol.run('EOL-1', 'EOL-2026-019', 'SIC-MOS-1200V', 'CUST-VOLT', 'VLT-INV-PWR', '2027-06-30', '2027-02-15', 180, 'ECR-2026-511 In Review', 'Migrate to SIC-INF-1200G2 Gen-2 die with thermal pad update.', 'Action Required');
  insertEol.run('EOL-2', 'EOL-2026-022', 'CON-AMP-38999', 'CUST-APEX', 'APX-FC4-MAIN', '2027-09-01', '2027-04-30', 65, 'Alternate Qualified', 'Drop-in alternate CON-TE-38999H approved for pilot.', 'Monitoring');

  // Threads & Messages
  const insertTh = db.prepare(`INSERT INTO threads (id, project_id, customer_account_id, subject, category, created_by, status, updated_at) VALUES (?,?,?,?,?,?,?,?)`);
  insertTh.run('TH-1', 'PROJ-101', 'CUST-APEX', 'ECO-402 Conformal Coat Thickness Sign-off', 'Engineering', 'Sarah Jenkins', 'Open', now);
  insertTh.run('TH-2', 'PROJ-301', 'CUST-VOLT', 'SiC Substrate Allocation & Dual-Source Plan', 'Supply Chain', 'David Kowalski', 'Open', now);
  insertTh.run('TH-3', 'PROJ-201', 'CUST-MED', 'DHL Customs Hold Resolution (SHP-9018)', 'Logistics', 'Marcus Chen', 'Open', now);

  const insertMsg = db.prepare(`INSERT INTO thread_messages (id, thread_id, author, role, body, attachment_name, created_at) VALUES (?,?,?,?,?,?,?)`);
  insertMsg.run('MSG-1', 'TH-1', 'Sarah Jenkins', 'Customer PM', 'Can the Austin team share the updated thermal cycling coupon photo before we sign ECO-402?', null, '2026-12-21T14:12:00Z');
  insertMsg.run('MSG-2', 'TH-1', 'Dr. Anya Patel', 'Quality Engineering', 'Uploaded the Form 3 addendum and cross-section micrographs. Zero delamination observed after 500 cycles.', 'ECO402_Coupon_Photos.pdf', '2026-12-22T09:45:00Z');
  insertMsg.run('MSG-3', 'TH-2', 'David Kowalski', 'Global Materials', 'Wolfspeed confirmed partial lot release of 400 dies on Jan 4. Parallel qualification of Infineon Gen-2 is 60% complete.', 'SiC_Allocation_Schedule.xlsx', '2026-12-22T16:30:00Z');
  insertMsg.run('MSG-4', 'TH-3', 'Marcus Chen', 'Production Planning', 'Updated commercial invoice with corrected HTS 9018.12 code sent to DHL brokerage.', 'CI_SHP9018_Rev2.pdf', '2026-12-23T08:15:00Z');

  // Knowledge Base
  const insertKb = db.prepare(`INSERT INTO knowledge_articles (id, title, category, summary, content, owner, sla_tag, updated_at) VALUES (?,?,?,?,?,?,?,?)`);
  insertKb.run('KB-1', 'AS9102 First Article Inspection (FAI) Guide', 'Test Procedures', 'Standard workflow and Form 1/2/3 evidence requirements for aerospace NPI releases.', 'Follow AS9102 Rev C. Include material certs, special process NADCAP references, and dimensional ballooned drawings.', 'Quality Engineering', 'SLA: 2 Business Days', '2026-12-01');
  insertKb.run('KB-2', 'Global RMA Intake & Triage SLA Matrix', 'SLAs & Contacts', 'Response times, return shipping labels, and repair quote approval rules.', 'Tier 1 Strategic: 2–4 hr triage response. Standard diagnostics completed within 5 business days of receipt.', 'After-Sales Service', 'Tier 1: 4 hrs', '2026-11-18');
  insertKb.run('KB-3', 'SMT & SiC Power Module Process Capabilities', 'Capabilities', 'Line tolerances, max board sizes, AOI/X-ray inspection limits, and cleanroom ratings.', 'Austin & Munich support IPC Class 3 assemblies down to 01005 passives and 0.35mm pitch BGAs. Penang supports 1200V SiC silver sintering.', 'Manufacturing Ops', 'Reference', '2026-12-10');
  insertKb.run('KB-4', 'Portal FAQ: Exports, Audit Bundles & RBAC', 'Training & FAQs', 'How customer segregation, saved views, and compliance bundle exports work.', 'Customer accounts only view their assigned programs and customer-visible documents. Use Analytics → Export Center for CSV/PDF packs.', 'Customer Success', 'Self-Serve', '2026-12-15');

  // Notifications
  const insertNotif = db.prepare(`INSERT INTO notifications (id, customer_account_id, type, severity, title, message, entity_ref, is_read, created_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  insertNotif.run('NTF-1', 'CUST-APEX', 'ECO Change', 'warning', 'ECO-2026-402 Awaiting Approval', 'Conformal coat thickness change impacts APX-FC4-MAIN FAI sign-off.', 'ECO-2026-402', 0, '2026-12-22T11:00:00Z');
  insertNotif.run('NTF-2', 'CUST-VOLT', 'Quality Alert', 'critical', 'SPC Out-of-Control: SiC Voiding > 14.5%', 'Subgroup SG-7 on Penang PWR-P3 triggered NCR-2026-112.', 'NCR-2026-112', 0, '2026-12-22T15:30:00Z');
  insertNotif.run('NTF-3', null, 'Cert Expiry', 'warning', 'IATF 16949 Renewal Due in 22 Days', 'Penang SMT Campus certificate expires 2027-01-14.', 'IATF-MY-33108', 0, '2026-12-21T09:00:00Z');
  insertNotif.run('NTF-4', 'CUST-MED', 'Shipment Exception', 'warning', 'DHL Customs Hold on SHP-2026-9018', 'Brokerage requested revised HS code commercial invoice.', 'SHP-2026-9018', 0, '2026-12-23T07:45:00Z');
  insertNotif.run('NTF-5', 'CUST-VOLT', 'Delay Risk', 'critical', 'Critical Path Milestone Delayed', 'MS-9 SiC Power Module Reliability slipped due to substrate allocation.', 'PROJ-301', 0, '2026-12-20T14:20:00Z');

  // Saved Views
  const insertView = db.prepare(`INSERT INTO saved_views (id, user_id, name, module, filters_json, share_token, created_at) VALUES (?,?,?,?,?,?,?)`);
  insertView.run('SV-1', 'USR-INT-EXEC', 'At-Risk NPI Milestones', 'programs', JSON.stringify({ health: 'Yellow,Red', stage: 'NPI' }), 'share-npi-risk-2026', '2026-12-18');
  insertView.run('SV-2', 'USR-INT-QE', 'Open Critical & Major NCRs', 'quality', JSON.stringify({ severity: 'Critical,Major', status: 'Open' }), 'share-ncr-open-q4', '2026-12-20');

  // Audit Logs
  const insertLog = db.prepare(`INSERT INTO audit_logs (id, actor, role, customer_account_id, entity_type, entity_id, action, details, created_at) VALUES (?,?,?,?,?,?,?,?,?)`);
  insertLog.run('LOG-1', 'Dr. Anya Patel', 'Quality Engineering', 'CUST-APEX', 'NCR', 'NCR-2026-109', 'Status Update', 'Moved from Containment to CAPA Open (D5).', '2026-12-21T10:12:00Z');
  insertLog.run('LOG-2', 'Sarah Jenkins', 'Program Management', 'CUST-APEX', 'Document', 'FAI-APX-401', 'Annotation Added', 'Requested coating coupon photos on Form 3.', '2026-12-22T14:05:00Z');
  insertLog.run('LOG-3', 'Marcus Chen', 'Manufacturing Ops', 'CUST-MED', 'Shipment', 'SHP-2026-9018', 'Exception Updated', 'Uploaded revised commercial invoice to DHL.', '2026-12-23T08:15:00Z');
  insertLog.run('LOG-4', 'Elena Vance', 'Executive / Admin', 'CUST-VOLT', 'Milestone', 'MS-9', 'Risk Flagged', 'Marked Delayed due to SiC substrate shortage.', '2026-12-20T14:20:00Z');

  // Integrations (Section 5)
  const insertInt = db.prepare(`INSERT INTO integrations (id, system_name, category, data_scope, status, last_sync, records_synced, latency_ms) VALUES (?,?,?,?,?,?,?,?)`);
  insertInt.run('INT-ERP', 'SAP S/4HANA ERP', 'ERP', 'Orders, POs, invoices summary, customer & item masters', 'Connected', '2026-12-23T08:55:00Z', 14820, 142);
  insertInt.run('INT-MES', 'FactoryIQ MES Live', 'MES / Shop-Floor', 'Work order progress, machine/test results, yields, timestamps', 'Connected', '2026-12-23T08:59:10Z', 92410, 48);
  insertInt.run('INT-PLM', 'Siemens Teamcenter PLM', 'PLM / Engineering', 'BOMs, ECO/ECR, drawings/specs, revisions', 'Connected', '2026-12-23T08:40:00Z', 5312, 215);
  insertInt.run('INT-QMS', 'MasterControl QMS', 'QMS / Lab', 'NCR/CAPA, audits, certification & test artifacts', 'Connected', '2026-12-23T08:50:00Z', 2180, 168);
  insertInt.run('INT-WMS', 'Manhattan WMS & Carriers', 'WMS / Logistics', 'Inventory, movements, shipments, tracking events', 'Degraded', '2026-12-23T08:12:00Z', 18640, 640);

  console.log('FactoryIQ database seeded successfully.');
}

if (require.main === module) {
  seed(true);
}

module.exports = { seed };
