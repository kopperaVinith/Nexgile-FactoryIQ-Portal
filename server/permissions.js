// Single source of truth for Nexgile-FactoryIQ Role-Based Access Control (Section 2 & 7)

const ROLE_MATRIX = {
  // ---------------- CUSTOMER ROLES (Strictly Customer-Account Segregated) ----------------
  'Customer: Engineering': {
    user_type: 'customer',
    modules: ['dashboard', 'programs', 'production', 'quality', 'collaboration'],
    capabilities: [
      'programs:view', 'production:summary', 'quality:view',
      'eco:create', 'docs:annotate', 'threads:post', 'exports:download'
    ],
    canView: 'Assigned customer programs, BOMs, ECO/ECRs, stage gates, customer production & quality summaries, 3D CAD/BOM viewer, and customer-visible engineering docs.',
    canDo: 'Submit ECO/ECR requests, add document markup annotations, post in project threads, and download evidence packs.',
  },
  'Customer: Supply Chain / Procurement': {
    user_type: 'customer',
    modules: ['dashboard', 'programs', 'supply-chain', 'after-sales', 'analytics'],
    capabilities: [
      'programs:view', 'supply_chain:view', 'after_sales:view',
      'forecast:submit', 'spares:order', 'exports:download', 'views:save'
    ],
    canView: 'Assigned POs, supplier lead times, allocated/consignment inventory, shipments/customs, obsolescence/EOL notices, forecasts, and spare parts.',
    canDo: 'Submit demand forecasts, order spare parts, save custom filter views, and export inventory/project CSVs.',
  },
  'Customer: Quality / Compliance': {
    user_type: 'customer',
    modules: ['dashboard', 'programs', 'production', 'quality', 'collaboration', 'analytics'],
    capabilities: [
      'programs:view', 'production:summary', 'quality:view',
      'ncr:create', 'docs:annotate', 'threads:post', 'exports:download', 'views:save'
    ],
    canView: 'Assigned FAI/PPAP packages, certifications & expiry status, customer NCR/CAPA/8Ds, SPC trends, audits, and compliance docs.',
    canDo: 'Log quality NCR issues, annotate FAI/PPAP documents, post in quality threads, and download Audit & Compliance Bundles.',
  },
  'Customer: Program / Project Management': {
    user_type: 'customer',
    modules: ['dashboard', 'programs', 'production', 'quality', 'supply-chain', 'after-sales', 'collaboration', 'analytics'],
    capabilities: [
      'programs:view', 'production:summary', 'quality:view', 'supply_chain:view', 'after_sales:view',
      'projects:create', 'eco:approve', 'forecast:submit', 'docs:annotate', 'threads:post', 'exports:download', 'views:save'
    ],
    canView: 'Full assigned program portfolio, Gantt milestones, work-order summaries, quality/shipment dashboards, RMAs, and release docs.',
    canDo: 'Create projects, approve & release customer ECOs, submit forecasts, collaborate in threads, and export evidence packs.',
  },
  'Customer: After-Sales / Service': {
    user_type: 'customer',
    modules: ['dashboard', 'after-sales', 'collaboration'],
    capabilities: [
      'after_sales:view', 'rma:create', 'repair:approve_quote', 'spares:order', 'threads:post', 'exports:download'
    ],
    canView: 'Assigned RMAs, repair diagnostics & quotes, warranty claims, spare parts catalog, EOL/LTB storage, and service SLA knowledge base.',
    canDo: 'Submit self-service RMAs, approve repair quotes, order spare parts, and export RMA reports.',
  },

  // ---------------- INTERNAL ROLES (Cross-Account + Deep Operational Telemetry) ----------------
  'Internal: Customer Success / Account Team': {
    user_type: 'internal',
    modules: ['dashboard', 'programs', 'production', 'quality', 'supply-chain', 'after-sales', 'collaboration', 'analytics'],
    capabilities: [
      'programs:view', 'production:deep_view', 'quality:view', 'supply_chain:view', 'after_sales:view', 'internal_docs:view',
      'projects:create', 'milestones:update', 'eco:create', 'eco:approve', 'docs:annotate', 'threads:post', 'exports:download', 'views:save'
    ],
    canView: 'All customer accounts, executive KPIs, predictive risk flags, internal deep views, SLAs, audit logs, and full document repository.',
    canDo: 'Create programs/projects, update milestones, manage ECO approvals, collaborate across accounts, save views, and export all bundles.',
  },
  'Internal: Production Planning': {
    user_type: 'internal',
    modules: ['dashboard', 'programs', 'production', 'supply-chain', 'analytics'],
    capabilities: [
      'programs:view', 'production:deep_view', 'supply_chain:view', 'internal_docs:view',
      'projects:create', 'milestones:update', 'forecast:submit', 'integrations:sync', 'exports:download', 'views:save'
    ],
    canView: 'Multi-site capacity, changeovers, bottlenecks, work orders, Gantt critical paths, MRP vs customer forecasts, and ERP/MES sync.',
    canDo: 'Update milestone schedules, align MRP/capacity forecasts, create projects, and trigger ERP/MES data syncs.',
  },
  'Internal: Manufacturing Ops': {
    user_type: 'internal',
    modules: ['dashboard', 'programs', 'production', 'quality', 'collaboration'],
    capabilities: [
      'programs:view', 'production:deep_view', 'quality:view', 'internal_docs:view',
      'milestones:update', 'ncr:create', 'threads:post', 'integrations:sync'
    ],
    canView: 'Full shop-floor MES telemetry, line assignments, WIP, OEE, cycle times, constraints, in-line AOI/X-ray Pareto, and work orders.',
    canDo: 'Update build milestones, log shop-floor NCRs, manage line transfers/constraints, and post floor updates in threads.',
  },
  'Internal: Quality Engineering': {
    user_type: 'internal',
    modules: ['dashboard', 'programs', 'production', 'quality', 'collaboration', 'analytics'],
    capabilities: [
      'programs:view', 'production:deep_view', 'quality:view', 'internal_docs:view',
      'ncr:create', 'ncr:close', 'eco:approve', 'docs:annotate', 'threads:post', 'integrations:sync', 'exports:download', 'views:save'
    ],
    canView: 'All site certifications, NCR/CAPA/8D investigations, SPC X-bar & Cp/Cpk charts, audits, Gage R&R, and defect Pareto across sites.',
    canDo: 'Log NCRs, verify & close 8D/CAPA actions, annotate/approve quality artifacts, sync QMS, and generate Audit Bundles.',
  },
  'Internal: Logistics / Supply Chain': {
    user_type: 'internal',
    modules: ['dashboard', 'programs', 'supply-chain', 'collaboration', 'analytics'],
    capabilities: [
      'programs:view', 'supply_chain:view', 'internal_docs:view',
      'forecast:submit', 'spares:order', 'threads:post', 'integrations:sync', 'exports:download', 'views:save'
    ],
    canView: 'Global POs, supplier scorecards, bin-level inventory, customs holds, shipment exceptions, obsolescence/LTB, and WMS connectors.',
    canDo: 'Submit MRP/capacity forecasts, trigger WMS & ERP syncs, coordinate customs resolution threads, and export inventory packages.',
  },
  'Internal: Service / Repair': {
    user_type: 'internal',
    modules: ['dashboard', 'after-sales', 'collaboration'],
    capabilities: [
      'after_sales:view', 'internal_docs:view',
      'rma:create', 'repair:update', 'repair:approve_quote', 'spares:order', 'threads:post', 'exports:download'
    ],
    canView: 'All customer RMAs, repair diagnostics, quote approvals, warranty eligibility, spare parts stock, EOL storage, and SLA playbooks.',
    canDo: 'Triage RMAs, update repair actions & quotes, process spare part orders, and export RMA/service datasets.',
  },
};

function getRolePolicy(role) {
  return ROLE_MATRIX[role] || {
    user_type: 'customer',
    modules: ['dashboard'],
    capabilities: [],
    canView: 'Restricted read-only dashboard.',
    canDo: 'View assigned summary only.',
  };
}

function hasCapability(user, capability) {
  if (!user) return false;
  const policy = getRolePolicy(user.role);
  return policy.capabilities.includes(capability);
}

function hasModule(user, moduleId) {
  if (!user) return false;
  const policy = getRolePolicy(user.role);
  return policy.modules.includes(moduleId);
}

module.exports = { ROLE_MATRIX, getRolePolicy, hasCapability, hasModule };
