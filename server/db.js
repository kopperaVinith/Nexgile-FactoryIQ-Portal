const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'factoryiq.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customer_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT,
      tier TEXT,
      account_owner TEXT,
      sla_response_hrs INTEGER DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      country TEXT NOT NULL,
      certifications TEXT,
      utilization_pct INTEGER DEFAULT 75,
      status TEXT DEFAULT 'Operational'
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      user_type TEXT NOT NULL CHECK(user_type IN ('internal','customer')),
      role TEXT NOT NULL,
      title TEXT,
      customer_account_id TEXT,
      FOREIGN KEY (customer_account_id) REFERENCES customer_accounts(id)
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      health TEXT NOT NULL CHECK(health IN ('Green','Yellow','Red')),
      owner TEXT NOT NULL,
      site_id TEXT NOT NULL,
      phase TEXT NOT NULL,
      on_time_pct INTEGER DEFAULT 95,
      budget_k INTEGER DEFAULT 0,
      summary TEXT,
      FOREIGN KEY (customer_account_id) REFERENCES customer_accounts(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN ('R&D','NPI','Production','Sustaining')),
      health TEXT NOT NULL CHECK(health IN ('Green','Yellow','Red')),
      owner TEXT NOT NULL,
      site_id TEXT NOT NULL,
      progress_pct INTEGER DEFAULT 0,
      start_date TEXT,
      target_date TEXT,
      risk_flag TEXT,
      status_note TEXT,
      updated_at TEXT,
      FOREIGN KEY (program_id) REFERENCES programs(id),
      FOREIGN KEY (customer_account_id) REFERENCES customer_accounts(id),
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      owner TEXT,
      planned_start TEXT,
      planned_end TEXT,
      actual_end TEXT,
      status TEXT NOT NULL,
      dependency TEXT,
      critical_path INTEGER DEFAULT 0,
      delay_reason TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS stage_gates (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      gate_name TEXT NOT NULL,
      status TEXT NOT NULL,
      requirements_pct INTEGER DEFAULT 0,
      design_review_status TEXT,
      prototype_iter INTEGER DEFAULT 1,
      qualification_status TEXT,
      approver TEXT,
      updated_at TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id TEXT PRIMARY KEY,
      wo_number TEXT NOT NULL,
      project_id TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      site_id TEXT NOT NULL,
      line_name TEXT NOT NULL,
      shift TEXT NOT NULL,
      build_stage TEXT NOT NULL,
      plan_qty INTEGER NOT NULL,
      output_qty INTEGER NOT NULL,
      wip_qty INTEGER NOT NULL,
      yield_pct REAL NOT NULL,
      rework_qty INTEGER DEFAULT 0,
      cycle_time_min REAL,
      throughput_hr REAL,
      bottleneck_note TEXT,
      status TEXT NOT NULL,
      updated_at TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS production_lines (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      name TEXT NOT NULL,
      technology TEXT,
      capacity_pct INTEGER NOT NULL,
      changeover_hrs REAL,
      wip_units INTEGER DEFAULT 0,
      yield_pct REAL DEFAULT 98.5,
      oee_pct REAL DEFAULT 84.0,
      constraint_note TEXT,
      transfer_status TEXT,
      active_project TEXT,
      status TEXT DEFAULT 'Running',
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    CREATE TABLE IF NOT EXISTS defect_records (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      line_name TEXT NOT NULL,
      station TEXT NOT NULL,
      inspection_type TEXT NOT NULL,
      defect_mode TEXT NOT NULL,
      count INTEGER NOT NULL,
      dppm INTEGER DEFAULT 0,
      recorded_date TEXT NOT NULL,
      customer_account_id TEXT
    );

    CREATE TABLE IF NOT EXISTS bom_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      revision TEXT NOT NULL,
      qty INTEGER NOT NULL,
      category TEXT,
      lifecycle_status TEXT NOT NULL CHECK(lifecycle_status IN ('Active','NRND','EOL')),
      stock_qty INTEGER DEFAULT 0,
      required_qty INTEGER DEFAULT 0,
      alternate_part TEXT,
      supplier_name TEXT,
      unit_cost REAL DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS ecos (
      id TEXT PRIMARY KEY,
      eco_number TEXT NOT NULL,
      project_id TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      revision_from TEXT,
      revision_to TEXT,
      impact_summary TEXT,
      status TEXT NOT NULL,
      owner TEXT,
      created_at TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      doc_number TEXT NOT NULL,
      title TEXT NOT NULL,
      project_id TEXT,
      customer_account_id TEXT,
      category TEXT NOT NULL,
      revision TEXT NOT NULL,
      baseline TEXT,
      status TEXT NOT NULL,
      compliance_standard TEXT,
      owner TEXT,
      expiry_date TEXT,
      customer_visible INTEGER DEFAULT 1,
      file_type TEXT DEFAULT 'PDF',
      size_kb INTEGER DEFAULT 420,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS document_annotations (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      author TEXT NOT NULL,
      note TEXT NOT NULL,
      section_ref TEXT,
      status TEXT DEFAULT 'Open',
      created_at TEXT,
      FOREIGN KEY (document_id) REFERENCES documents(id)
    );

    CREATE TABLE IF NOT EXISTS certifications (
      id TEXT PRIMARY KEY,
      standard TEXT NOT NULL,
      scope TEXT NOT NULL,
      site_id TEXT NOT NULL,
      cert_number TEXT NOT NULL,
      issuer TEXT,
      issue_date TEXT,
      expiry_date TEXT NOT NULL,
      status TEXT NOT NULL,
      renewal_task TEXT,
      FOREIGN KEY (site_id) REFERENCES sites(id)
    );

    CREATE TABLE IF NOT EXISTS ncrs (
      id TEXT PRIMARY KEY,
      ncr_number TEXT NOT NULL,
      project_id TEXT,
      customer_account_id TEXT NOT NULL,
      site_id TEXT NOT NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('Critical','Major','Minor')),
      status TEXT NOT NULL,
      owner TEXT,
      defect_summary TEXT,
      containment TEXT,
      rca_5why TEXT,
      fishbone_factor TEXT,
      eight_d_step TEXT,
      capa_action TEXT,
      effectiveness_verified INTEGER DEFAULT 0,
      escaped_defect INTEGER DEFAULT 0,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS spc_metrics (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      characteristic TEXT NOT NULL,
      subgroup TEXT NOT NULL,
      value REAL NOT NULL,
      cl REAL NOT NULL,
      ucl REAL NOT NULL,
      lcl REAL NOT NULL,
      cp REAL NOT NULL,
      cpk REAL NOT NULL,
      ooc INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audits (
      id TEXT PRIMARY KEY,
      audit_number TEXT NOT NULL,
      site_id TEXT NOT NULL,
      type TEXT NOT NULL,
      standard TEXT,
      scheduled_date TEXT,
      auditor TEXT,
      status TEXT NOT NULL,
      checklist_pct INTEGER DEFAULT 0,
      findings_open INTEGER DEFAULT 0,
      findings_closed INTEGER DEFAULT 0,
      gage_rr_status TEXT
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      region TEXT,
      otd_pct REAL,
      quality_ppm INTEGER,
      avg_lead_days INTEGER,
      score REAL,
      tier TEXT,
      risk_level TEXT
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      po_number TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      customer_account_id TEXT,
      part_number TEXT NOT NULL,
      qty INTEGER NOT NULL,
      unit_price REAL DEFAULT 0,
      order_date TEXT,
      eta_date TEXT,
      status TEXT NOT NULL,
      incoming_inspection TEXT,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id TEXT PRIMARY KEY,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      site_id TEXT NOT NULL,
      location_bin TEXT,
      customer_account_id TEXT,
      global_stock INTEGER DEFAULT 0,
      allocated_qty INTEGER DEFAULT 0,
      available_qty INTEGER DEFAULT 0,
      consignment_qty INTEGER DEFAULT 0,
      min_threshold INTEGER DEFAULT 0,
      max_threshold INTEGER DEFAULT 0,
      lifecycle_status TEXT DEFAULT 'Active',
      lot_number TEXT
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id TEXT PRIMARY KEY,
      shipment_number TEXT NOT NULL,
      project_id TEXT,
      customer_account_id TEXT NOT NULL,
      origin_site TEXT,
      destination TEXT,
      carrier TEXT,
      tracking_number TEXT,
      status TEXT NOT NULL,
      customs_milestone TEXT,
      exception_alert TEXT,
      eta_date TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS forecasts (
      id TEXT PRIMARY KEY,
      customer_account_id TEXT NOT NULL,
      part_number TEXT NOT NULL,
      period TEXT NOT NULL,
      customer_qty INTEGER NOT NULL,
      mrp_qty INTEGER NOT NULL,
      capacity_commit INTEGER NOT NULL,
      actual_qty INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Aligned'
    );

    CREATE TABLE IF NOT EXISTS rmas (
      id TEXT PRIMARY KEY,
      rma_number TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      project_id TEXT,
      part_number TEXT NOT NULL,
      serial_number TEXT,
      qty INTEGER DEFAULT 1,
      reason_code TEXT NOT NULL,
      triage_status TEXT NOT NULL,
      tracking_number TEXT,
      description TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS repair_cases (
      id TEXT PRIMARY KEY,
      case_number TEXT NOT NULL,
      rma_id TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      diagnostics TEXT,
      quote_amount REAL DEFAULT 0,
      quote_status TEXT,
      repair_actions TEXT,
      final_test_result TEXT,
      outbound_tracking TEXT,
      status TEXT NOT NULL,
      updated_at TEXT,
      FOREIGN KEY (rma_id) REFERENCES rmas(id)
    );

    CREATE TABLE IF NOT EXISTS warranty_claims (
      id TEXT PRIMARY KEY,
      claim_number TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      part_number TEXT NOT NULL,
      serial_number TEXT,
      coverage_status TEXT NOT NULL,
      failure_mode TEXT,
      claim_amount REAL DEFAULT 0,
      status TEXT NOT NULL,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id TEXT PRIMARY KEY,
      part_number TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      stock_qty INTEGER DEFAULT 0,
      unit_price REAL DEFAULT 0,
      lead_time_days INTEGER DEFAULT 5,
      cross_ref TEXT,
      status TEXT DEFAULT 'In Stock'
    );

    CREATE TABLE IF NOT EXISTS spare_part_orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      customer_account_id TEXT NOT NULL,
      part_number TEXT NOT NULL,
      qty INTEGER NOT NULL,
      total_price REAL,
      status TEXT NOT NULL,
      eta_date TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS eol_notices (
      id TEXT PRIMARY KEY,
      notice_number TEXT NOT NULL,
      part_number TEXT NOT NULL,
      customer_account_id TEXT,
      affected_project TEXT,
      eol_date TEXT,
      ltb_deadline TEXT,
      storage_qty INTEGER DEFAULT 0,
      redesign_status TEXT,
      migration_plan TEXT,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      customer_account_id TEXT,
      subject TEXT NOT NULL,
      category TEXT,
      created_by TEXT NOT NULL,
      status TEXT DEFAULT 'Open',
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS thread_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      author TEXT NOT NULL,
      role TEXT,
      body TEXT NOT NULL,
      attachment_name TEXT,
      created_at TEXT,
      FOREIGN KEY (thread_id) REFERENCES threads(id)
    );

    CREATE TABLE IF NOT EXISTS knowledge_articles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT,
      content TEXT,
      owner TEXT,
      sla_tag TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      customer_account_id TEXT,
      type TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      entity_ref TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS saved_views (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      module TEXT NOT NULL,
      filters_json TEXT NOT NULL,
      share_token TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      role TEXT,
      customer_account_id TEXT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      system_name TEXT NOT NULL,
      category TEXT NOT NULL,
      data_scope TEXT NOT NULL,
      status TEXT NOT NULL,
      last_sync TEXT,
      records_synced INTEGER DEFAULT 0,
      latency_ms INTEGER DEFAULT 120
    );
  `);
}

module.exports = { db, initSchema, dbPath };
