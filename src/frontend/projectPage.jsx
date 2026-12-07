import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  LoadingButton,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';

const kpiCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.200',
  flexGrow: 1,
  minWidth: '200px'
});

const headerBarStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.200'
});

function formatUsd(cents) {
  const num = Number(cents || 0) / 100;
  return '$' + num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
}

function clauseTypeLozenge(type) {
  if (type === 'QUOTA') return <Lozenge appearance="inprogress">QUOTA</Lozenge>;
  if (type === 'EXCLUSION') return <Lozenge appearance="removed">EXCLUSION</Lozenge>;
  if (type === 'CO_AMENDMENT') return <Lozenge appearance="moved">CO AMENDMENT</Lozenge>;
  return <Lozenge appearance="success">INCLUSION</Lozenge>;
}

function coStatusLozenge(status) {
  if (status === 'APPROVED') return <Lozenge appearance="success">APPROVED</Lozenge>;
  if (status === 'WAIVED') return <Lozenge appearance="moved">WAIVED</Lozenge>;
  return <Lozenge appearance="inprogress">DRAFT</Lozenge>;
}

const ProjectPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [banner, setBanner] = useState(null);
  const [error, setError] = useState(null);

  // Extract & Lock Modal
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState('');

  // Workflow Gate Guide Modal
  const [gateModalOpen, setGateModalOpen] = useState(false);

  // Edit / Add Clause Modal
  const [clauseModalMode, setClauseModalMode] = useState(''); // 'add' | 'edit' | ''
  const [editingClause, setEditingClause] = useState(null);
  const [editCode, setEditCode] = useState('');
  const [editType, setEditType] = useState('QUOTA');
  const [editTitle, setEditTitle] = useState('');
  const [editExcerpt, setEditExcerpt] = useState('');
  const [editUnitType, setEditUnitType] = useState('COUNT');
  const [editKeywords, setEditKeywords] = useState('');
  const [editLimit, setEditLimit] = useState('2');
  const [editRateUsd, setEditRateUsd] = useState('180');
  const [editRole, setEditRole] = useState('Senior Engineer');
  const [editBaselineHours, setEditBaselineHours] = useState('16');

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const res = await invoke('getProjectDashboard');
      setData(res);
      if (res?.contract?.confluence_page_id) {
        setSelectedPageId(res.contract.confluence_page_id);
      } else if (res?.confluencePages?.length > 0 && !selectedPageId) {
        setSelectedPageId(res.confluencePages[0].id);
      }
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, [selectedPageId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSeedDemo = async () => {
    setBusyAction('seed');
    setBanner(null);
    setError(null);
    try {
      const res = await invoke('seedAgencyDemo');
      const blockedSummary = (res.blockedIssues || [])
        .map((b) => `${b.key} (${b.status})`)
        .join(', ');
      setBanner({
        appearance: 'confirmation',
        title: `Agency Demo Seeded in ${(res.elapsedMs / 1000).toFixed(1)}s`,
        body: `Created SOW "${res.sowTitle}" (${res.clauseCount} clauses), 5 closed worklogged issues (${(res.historicalIssueKeys || []).join(', ')}), and 2 blocked scope-creep issues: ${blockedSummary}.`
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleExtractLock = async (overridePageId) => {
    const targetPageId = overridePageId || selectedPageId;
    if (!targetPageId) return;
    setBusyAction('lock');
    setBanner(null);
    setError(null);
    try {
      const res = await invoke('extractAndLockSow', { pageId: targetPageId });
      setLockModalOpen(false);
      setBanner({
        appearance: 'confirmation',
        title: 'SOW Baseline Locked',
        body: `Extracted and locked ${res.clauseCount} clauses from "${res.contract?.confluence_title}" (v${res.contract?.locked_version}).`
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const openAddClause = () => {
    setClauseModalMode('add');
    setEditingClause(null);
    setEditCode('');
    setEditType('QUOTA');
    setEditTitle('');
    setEditExcerpt('');
    setEditUnitType('COUNT');
    setEditKeywords('');
    setEditLimit('2');
    setEditRateUsd('180');
    setEditRole('Senior Engineer');
    setEditBaselineHours('16');
  };

  const openEditClause = (clause) => {
    setClauseModalMode('edit');
    setEditingClause(clause);
    setEditCode(clause.clause_code || '');
    setEditType(clause.clause_type || 'QUOTA');
    setEditTitle(clause.title || '');
    setEditExcerpt(clause.excerpt || '');
    setEditUnitType(clause.unit_type || 'COUNT');
    setEditKeywords(clause.keywords || '');
    setEditLimit(String(clause.quota_limit || 0));
    setEditRateUsd(String(Math.round((clause.rate_cents || 16000) / 100)));
    setEditRole(clause.role_name || 'Senior Engineer');
    setEditBaselineHours(String(clause.baseline_hours || 16));
  };

  const handleSaveClause = async () => {
    setBusyAction('editClause');
    setError(null);
    try {
      if (clauseModalMode === 'add') {
        await invoke('addClause', {
          clauseCode: editCode,
          clauseType: editType,
          title: editTitle,
          excerpt: editExcerpt,
          unitType: editUnitType,
          keywords: editKeywords,
          quotaLimit: Number(editLimit),
          rateUsd: Number(editRateUsd),
          roleName: editRole,
          baselineHours: Number(editBaselineHours)
        });
        setClauseModalMode('');
        setBanner({
          appearance: 'confirmation',
          title: 'Added SOW Clause',
          body: `Saved "${editTitle}" to Forge SQL.`
        });
      } else if (editingClause) {
        await invoke('updateClause', {
          clauseId: editingClause.id,
          clauseType: editType,
          title: editTitle,
          excerpt: editExcerpt,
          unitType: editUnitType,
          keywords: editKeywords,
          quotaLimit: Number(editLimit),
          rateUsd: Number(editRateUsd),
          roleName: editRole,
          baselineHours: Number(editBaselineHours)
        });
        setClauseModalMode('');
        setEditingClause(null);
        setBanner({
          appearance: 'confirmation',
          title: `Updated Clause ${editingClause.clause_code}`,
          body: 'Saved clause terms, keywords, quota limit, and rate card values to Forge SQL.'
        });
      }
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteClause = async () => {
    if (!editingClause) return;
    setBusyAction('deleteClause');
    setError(null);
    try {
      const code = editingClause.clause_code;
      await invoke('deleteClause', { clauseId: editingClause.id });
      setClauseModalMode('');
      setEditingClause(null);
      setBanner({
        appearance: 'confirmation',
        title: `Deleted Clause ${code}`,
        body: 'Removed clause from the project SOW ledger.'
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleReauditOpenIssues = async () => {
    setBusyAction('reaudit');
    setBanner(null);
    setError(null);
    try {
      const res = await invoke('reauditProjectIssues');
      setBanner({
        appearance: 'confirmation',
        title: `Re-Audited ${res.reauditedCount} Open Issue(s)`,
        body: `Checked ${res.totalChecked} open issues (${res.skippedApprovedCount} approved/waived preserved, ${res.blockedCount} currently blocked).`
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleEnforcementMode = async () => {
    const current = data?.contract?.enforcement_mode || 'HARD_GATE';
    const nextMode = current === 'HARD_GATE' ? 'ADVISORY' : 'HARD_GATE';
    setBusyAction('mode');
    setBanner(null);
    setError(null);
    try {
      const res = await invoke('setEnforcementMode', { mode: nextMode });
      setBanner({
        appearance: 'confirmation',
        title: nextMode === 'ADVISORY' ? 'Switched to Advisory Mode' : 'Switched to Hard Gate Mode',
        body:
          nextMode === 'ADVISORY'
            ? `Synced ${res.syncedIssues} issue(s). Out-of-scope work is flagged and tracked on the dashboard without blocking transitions into In Progress.`
            : `Synced ${res.syncedIssues} issue(s). Unapproved or edited out-of-scope issues are now blocked from entering In Progress.`
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleApproveCo = async (coNumber) => {
    setBusyAction(`approve_${coNumber}`);
    setError(null);
    try {
      await invoke('approveChangeOrder', { coNumber });
      setBanner({
        appearance: 'confirmation',
        title: `Change Order #${coNumber} Approved`,
        body: 'Quota expanded / amendment recorded, Recovered Revenue updated, and Jira gate unlocked.'
      });
      await loadDashboard();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusyAction('');
    }
  };

  if (loading) {
    return (
      <Box padding="space.400">
        <Inline alignBlock="center" space="space.150">
          <Spinner size="medium" />
          <Text>Loading ScopeLedger Contract Ledger...</Text>
        </Inline>
      </Box>
    );
  }

  const contract = data?.contract;
  const metrics = data?.metrics || {};
  const clauses = data?.clauses || [];
  const changeOrders = data?.changeOrders || [];
  const drift = data?.drift || {};
  const gate = data?.workflowGate || {};
  const enforcementMode = contract?.enforcement_mode || 'HARD_GATE';
  const isProjectAdmin = data?.permissions?.isProjectAdmin !== false;
  const pageOptions = (data?.confluencePages || []).map((p) => ({
    label: `${p.title} (v${p.version})`,
    value: p.id
  }));
  const clauseTypeOptions = [
    { label: 'QUOTA (Allowance / Retainer)', value: 'QUOTA' },
    { label: 'EXCLUSION (Out-of-Scope Red Line)', value: 'EXCLUSION' },
    { label: 'INCLUSION (Core Scope)', value: 'INCLUSION' }
  ];
  const unitTypeOptions = [
    { label: 'COUNT (Deliverables / Units)', value: 'COUNT' },
    { label: 'HOURS (Retainer Hours Pool)', value: 'HOURS' }
  ];

  const clauseHead = {
    cells: [
      { key: 'code', content: 'Clause ID' },
      { key: 'type', content: 'Type' },
      { key: 'terms', content: 'Deliverable & Verbatim Excerpt' },
      { key: 'quota', content: 'Quota Usage' },
      { key: 'rate', content: 'Role & Rate' },
      { key: 'actions', content: 'Action' }
    ]
  };

  const clauseRows = clauses.map((c) => {
    const isQuota = c.clause_type === 'QUOTA';
    const isHours = String(c.unit_type || 'COUNT').toUpperCase() === 'HOURS';
    const ratio = isQuota && c.quota_limit > 0 ? Math.min(1, c.used_units / c.quota_limit) : 0;
    const isFull = isQuota && c.used_units >= c.quota_limit;

    return {
      key: c.id,
      cells: [
        { key: 'code', content: <Text weight="bold">{c.clause_code}</Text> },
        { key: 'type', content: clauseTypeLozenge(c.clause_type) },
        {
          key: 'terms',
          content: (
            <Stack space="space.050">
              <Text weight="semibold">{c.title}</Text>
              <Text size="small">{c.excerpt}</Text>
            </Stack>
          )
        },
        {
          key: 'quota',
          content: isQuota ? (
            <Stack space="space.050">
              <Inline space="space.100" alignBlock="center">
                <Text weight="bold">
                  {c.used_units} / {c.quota_limit}{isHours ? ' hrs' : ''}
                </Text>
                {isFull ? <Lozenge appearance="removed">FULL</Lozenge> : null}
              </Inline>
              <ProgressBar
                appearance={isFull ? 'inverse' : 'success'}
                value={ratio}
                ariaLabel={`${c.clause_code} quota progress`}
              />
            </Stack>
          ) : (
            <Text>—</Text>
          )
        },
        {
          key: 'rate',
          content: (
            <Stack space="space.025">
              <Text>{c.role_name}</Text>
              <Text weight="bold">{formatUsd(c.rate_cents)}/hr</Text>
            </Stack>
          )
        },
        {
          key: 'actions',
          content: (
            <Button
              appearance="subtle"
              isDisabled={!isProjectAdmin}
              onClick={() => openEditClause(c)}
            >
              Edit
            </Button>
          )
        }
      ]
    };
  });

  const coHead = {
    cells: [
      { key: 'num', content: 'CO #' },
      { key: 'issue', content: 'Jira Issue' },
      { key: 'type', content: 'Type' },
      { key: 'status', content: 'Status' },
      { key: 'effort', content: 'Effort & Rate' },
      { key: 'total', content: 'Value (USD)' },
      { key: 'doc', content: 'Document / Reason' },
      { key: 'action', content: 'Action' }
    ]
  };

  const coRows = changeOrders.map((co) => ({
    key: co.co_number,
    cells: [
      { key: 'num', content: <Text weight="bold">{co.co_number}</Text> },
      { key: 'issue', content: <Text>{co.issue_key}</Text> },
      {
        key: 'type',
        content:
          co.order_type === 'WAIVER' ? (
            <Lozenge appearance="moved">WAIVER</Lozenge>
          ) : (
            <Lozenge appearance="new">PAID CO</Lozenge>
          )
      },
      { key: 'status', content: coStatusLozenge(co.status) },
      {
        key: 'effort',
        content: (
          <Text>
            {co.estimated_hours}h × {formatUsd(co.rate_cents)}/hr (+{co.risk_buffer_pct}%)
          </Text>
        )
      },
      { key: 'total', content: <Text weight="bold">{formatUsd(co.total_cents)}</Text> },
      {
        key: 'doc',
        content: co.confluence_url ? (
          <Link href={co.confluence_url} openNewTab>
            View Confluence Quote
          </Link>
        ) : (
          <Text>{co.waiver_reason || '—'}</Text>
        )
      },
      {
        key: 'action',
        content:
          co.order_type === 'PAID_CO' && co.status === 'DRAFT' ? (
            <LoadingButton
              appearance="primary"
              isDisabled={!isProjectAdmin}
              isLoading={busyAction === `approve_${co.co_number}`}
              onClick={() => handleApproveCo(co.co_number)}
            >
              Mark Client Approved
            </LoadingButton>
          ) : (
            <Text>—</Text>
          )
      }
    ]
  }));

  return (
    <Box padding="space.300">
      <Stack space="space.250">
        {/* Top Action Bar */}
        <Box xcss={headerBarStyle}>
          <Inline spread="space-between" alignBlock="center" shouldWrap rowSpace="space.150">
            <Stack space="space.075">
              <Inline space="space.100" alignBlock="center">
                <Heading size="large">ScopeLedger</Heading>
                <Lozenge appearance="success">RUNS ON ATLASSIAN</Lozenge>
                {contract ? (
                  <Lozenge appearance="inprogress">
                    SOW LOCKED v{contract.locked_version}
                  </Lozenge>
                ) : (
                  <Lozenge appearance="default">NO SOW LOCKED</Lozenge>
                )}
                <Lozenge appearance={gate.attached ? 'success' : 'moved'}>
                  {gate.attached ? 'WORKFLOW GATE ACTIVE' : 'WORKFLOW GATE: SETUP NEEDED'}
                </Lozenge>
                {contract ? (
                  <Lozenge appearance={enforcementMode === 'ADVISORY' ? 'new' : 'removed'}>
                    {enforcementMode === 'ADVISORY' ? 'ADVISORY MODE' : 'HARD GATE'}
                  </Lozenge>
                ) : null}
              </Inline>
              {contract ? (
                <Inline space="space.100" alignBlock="center">
                  <Text>Bound SOW:</Text>
                  <Link href={contract.confluence_url} openNewTab>
                    {contract.confluence_title}
                  </Link>
                </Inline>
              ) : (
                <Text>
                  Turn Confluence SOWs into deterministic Jira quota ledgers and billable Change Orders.
                </Text>
              )}
            </Stack>

            <ButtonGroup>
              <Button appearance="subtle" onClick={() => setGateModalOpen(true)}>
                Workflow Gate
              </Button>
              {contract ? (
                <LoadingButton
                  appearance="subtle"
                  isDisabled={!isProjectAdmin}
                  isLoading={busyAction === 'mode'}
                  onClick={handleToggleEnforcementMode}
                >
                  {enforcementMode === 'ADVISORY' ? 'Switch to Hard Gate' : 'Switch to Advisory'}
                </LoadingButton>
              ) : null}
              {contract ? (
                <LoadingButton
                  appearance="subtle"
                  isDisabled={!isProjectAdmin}
                  isLoading={busyAction === 'reaudit'}
                  onClick={handleReauditOpenIssues}
                >
                  Re-Audit Open Issues
                </LoadingButton>
              ) : null}
              <Button
                appearance="default"
                isDisabled={!isProjectAdmin}
                onClick={() => setLockModalOpen(true)}
              >
                Extract &amp; Lock SOW
              </Button>
              <LoadingButton
                appearance="primary"
                isDisabled={!isProjectAdmin}
                isLoading={busyAction === 'seed'}
                onClick={handleSeedDemo}
              >
                Seed Agency Demo
              </LoadingButton>
            </ButtonGroup>
          </Inline>
        </Box>

        {/* RBAC Read-Only Banner for Non-Admins */}
        {!isProjectAdmin ? (
          <SectionMessage appearance="information" title="Read-Only Commercial Ledger">
            <Text>
              You are viewing ScopeLedger as a project contributor. A Jira Project Administrator is
              required to modify SOW clauses, approve Change Orders, or bulk re-audit open issues.
            </Text>
          </SectionMessage>
        ) : null}

        {/* Alerts */}
        {error ? (
          <SectionMessage appearance="error" title="Action Failed">
            <Text>{error}</Text>
          </SectionMessage>
        ) : null}

        {banner ? (
          <SectionMessage appearance={banner.appearance} title={banner.title}>
            <Text>{banner.body}</Text>
          </SectionMessage>
        ) : null}

        {drift.drifted && contract ? (
          <SectionMessage appearance="warning" title="SOW Drift Detected">
            <Stack space="space.100">
              <Text>
                Confluence page &ldquo;{contract.confluence_title}&rdquo; is now at v{drift.currentVersion},
                newer than your locked baseline v{contract.locked_version}.
              </Text>
              <Inline>
                <LoadingButton
                  appearance="warning"
                  isLoading={busyAction === 'lock'}
                  onClick={() => handleExtractLock(contract.confluence_page_id)}
                >
                  Re-Extract &amp; Re-Lock Baseline
                </LoadingButton>
              </Inline>
            </Stack>
          </SectionMessage>
        ) : null}

        {/* 3 Core KPI Cards */}
        <Inline space="space.200" shouldWrap>
          <Box xcss={kpiCardStyle}>
            <Stack space="space.075">
              <Text size="small" weight="semibold">
                RECOVERED REVENUE
              </Text>
              <Inline space="space.100" alignBlock="center">
                <Heading size="xlarge">{formatUsd(metrics.recoveredRevenueCents)}</Heading>
                <Lozenge appearance="success">{metrics.approvedCoCount || 0} APPROVED</Lozenge>
              </Inline>
              <Text size="small">
                Draft CO pipeline: {formatUsd(metrics.pendingCoValueCents)} ({metrics.draftCoCount || 0})
              </Text>
            </Stack>
          </Box>

          <Box xcss={kpiCardStyle}>
            <Stack space="space.075">
              <Text size="small" weight="semibold">
                WAIVED GOODWILL VALUE
              </Text>
              <Inline space="space.100" alignBlock="center">
                <Heading size="xlarge">{formatUsd(metrics.waivedValueCents)}</Heading>
                <Lozenge appearance="moved">{metrics.waivedCount || 0} WAIVERS</Lozenge>
              </Inline>
              <Text size="small">Tracked commercial concessions for renewal leverage</Text>
            </Stack>
          </Box>

          <Box xcss={kpiCardStyle}>
            <Stack space="space.075">
              <Text size="small" weight="semibold">
                BLOCKED SCOPE CREEPS
              </Text>
              <Inline space="space.100" alignBlock="center">
                <Heading size="xlarge">{metrics.blockedCount || 0}</Heading>
                <Lozenge appearance="removed">GATED</Lozenge>
              </Inline>
              <Text size="small">Total audited issues in ledger: {metrics.totalAuditedCount || 0}</Text>
            </Stack>
          </Box>
        </Inline>

        {/* Main 2-Tab Ledger */}
        {!contract ? (
          <EmptyState
            header="No SOW Baseline Locked for This Project"
            description='Click "Seed Agency Demo" to populate a complete Confluence SOW, 5 historical worklogged Jira issues, and 2 blocked scope-creep tickets in under 10 seconds — or click "Extract & Lock SOW" to bind an existing Confluence page.'
            primaryAction={
              <LoadingButton
                appearance="primary"
                isLoading={busyAction === 'seed'}
                onClick={handleSeedDemo}
              >
                Seed Agency Demo
              </LoadingButton>
            }
          />
        ) : (
          <Tabs id="scopeledger-tabs">
            <TabList>
              <Tab>SOW Clauses &amp; Quota Ledger ({clauses.length})</Tab>
              <Tab>Change Orders &amp; Waivers ({changeOrders.length})</Tab>
            </TabList>

            <TabPanel>
              <Box paddingBlockStart="space.200">
                <Stack space="space.150">
                  <Inline spread="space-between" alignBlock="center">
                    <Text size="small">
                      Clauses enforce deterministic COUNT deliverables, HOURS retainers, and Explicit Exclusions.
                    </Text>
                    <Button
                      appearance="default"
                      isDisabled={!isProjectAdmin}
                      onClick={openAddClause}
                    >
                      + Add Clause
                    </Button>
                  </Inline>
                  <DynamicTable
                    head={clauseHead}
                    rows={clauseRows}
                    emptyView={<Text>No SOW clauses found.</Text>}
                  />
                </Stack>
              </Box>
            </TabPanel>

            <TabPanel>
              <Box paddingBlockStart="space.200">
                <DynamicTable
                  head={coHead}
                  rows={coRows}
                  emptyView={
                    <Text>
                      No Change Orders or Waivers recorded yet. Open a blocked Jira issue and click
                      &ldquo;Generate Change Order&rdquo; in the ScopeLedger right-hand panel.
                    </Text>
                  }
                />
              </Box>
            </TabPanel>
          </Tabs>
        )}

        {/* Extract & Lock SOW Modal */}
        <ModalTransition>
          {lockModalOpen ? (
            <Modal onClose={() => setLockModalOpen(false)}>
              <ModalHeader>
                <ModalTitle>Extract &amp; Lock Confluence SOW</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Text>
                    Select a Confluence page containing your Statement of Work. ScopeLedger will
                    extract Quotas, Explicit Exclusions, Inclusions, and Role Rates into Forge SQL.
                  </Text>
                  <Label labelFor="sow-page-select">Confluence SOW Page</Label>
                  <Select
                    inputId="sow-page-select"
                    options={pageOptions}
                    value={pageOptions.find((o) => o.value === selectedPageId) || null}
                    onChange={(opt) => setSelectedPageId(opt?.value || '')}
                    placeholder="Choose a Confluence page..."
                  />
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="subtle" onClick={() => setLockModalOpen(false)}>
                  Cancel
                </Button>
                <LoadingButton
                  appearance="primary"
                  isLoading={busyAction === 'lock'}
                  isDisabled={!selectedPageId}
                  onClick={() => handleExtractLock(selectedPageId)}
                >
                  Extract &amp; Lock
                </LoadingButton>
              </ModalFooter>
            </Modal>
          ) : null}
        </ModalTransition>

        {/* Add / Edit Clause Modal */}
        <ModalTransition>
          {clauseModalMode ? (
            <Modal
              onClose={() => {
                setClauseModalMode('');
                setEditingClause(null);
              }}
            >
              <ModalHeader>
                <ModalTitle>
                  {clauseModalMode === 'add'
                    ? 'Add SOW Clause to Ledger'
                    : `Edit Clause ${editingClause?.clause_code} — ${editingClause?.title}`}
                </ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Inline space="space.150">
                    <Stack space="space.050">
                      <Label labelFor="edit-type">Clause Type</Label>
                      <Select
                        inputId="edit-type"
                        options={clauseTypeOptions}
                        value={clauseTypeOptions.find((o) => o.value === editType) || clauseTypeOptions[0]}
                        onChange={(opt) => setEditType(opt?.value || 'QUOTA')}
                      />
                    </Stack>
                    {clauseModalMode === 'add' ? (
                      <Stack space="space.050">
                        <Label labelFor="edit-code">Clause Code (optional)</Label>
                        <Textfield
                          id="edit-code"
                          placeholder="Auto (e.g. Q-04, EX-04)"
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value)}
                        />
                      </Stack>
                    ) : null}
                  </Inline>
                  <Stack space="space.050">
                    <Label labelFor="edit-title">Deliverable / Clause Title</Label>
                    <Textfield
                      id="edit-title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="edit-excerpt">Verbatim SOW Excerpt</Label>
                    <Textfield
                      id="edit-excerpt"
                      value={editExcerpt}
                      onChange={(e) => setEditExcerpt(e.target.value)}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="edit-keywords">Matching Keywords (comma-separated, EN/ZH supported)</Label>
                    <Textfield
                      id="edit-keywords"
                      placeholder="e.g. stripe,webhook,支付,接口"
                      value={editKeywords}
                      onChange={(e) => setEditKeywords(e.target.value)}
                    />
                  </Stack>
                  {editType === 'QUOTA' ? (
                    <Inline space="space.150">
                      <Stack space="space.050">
                        <Label labelFor="edit-unit-type">Quota Unit</Label>
                        <Select
                          inputId="edit-unit-type"
                          options={unitTypeOptions}
                          value={unitTypeOptions.find((o) => o.value === editUnitType) || unitTypeOptions[0]}
                          onChange={(opt) => setEditUnitType(opt?.value || 'COUNT')}
                        />
                      </Stack>
                      <Stack space="space.050">
                        <Label labelFor="edit-limit">
                          {editUnitType === 'HOURS' ? 'Quota Limit (Hours)' : 'Quota Limit (Count)'}
                        </Label>
                        <Textfield
                          id="edit-limit"
                          value={editLimit}
                          onChange={(e) => setEditLimit(e.target.value)}
                        />
                      </Stack>
                    </Inline>
                  ) : null}
                  <Inline space="space.150">
                    <Stack space="space.050">
                      <Label labelFor="edit-role">Role Name</Label>
                      <Textfield
                        id="edit-role"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                      />
                    </Stack>
                    <Stack space="space.050">
                      <Label labelFor="edit-rate">Hourly Rate (USD)</Label>
                      <Textfield
                        id="edit-rate"
                        value={editRateUsd}
                        onChange={(e) => setEditRateUsd(e.target.value)}
                      />
                    </Stack>
                    <Stack space="space.050">
                      <Label labelFor="edit-hours">Baseline Hours</Label>
                      <Textfield
                        id="edit-hours"
                        value={editBaselineHours}
                        onChange={(e) => setEditBaselineHours(e.target.value)}
                      />
                    </Stack>
                  </Inline>
                </Stack>
              </ModalBody>
              <ModalFooter>
                {clauseModalMode === 'edit' && editingClause ? (
                  <LoadingButton
                    appearance="danger"
                    isLoading={busyAction === 'deleteClause'}
                    onClick={handleDeleteClause}
                  >
                    Delete Clause
                  </LoadingButton>
                ) : null}
                <Button
                  appearance="subtle"
                  onClick={() => {
                    setClauseModalMode('');
                    setEditingClause(null);
                  }}
                >
                  Cancel
                </Button>
                <LoadingButton
                  appearance="primary"
                  isDisabled={!editTitle.trim()}
                  isLoading={busyAction === 'editClause'}
                  onClick={handleSaveClause}
                >
                  Save to Ledger
                </LoadingButton>
              </ModalFooter>
            </Modal>
          ) : null}
        </ModalTransition>

        {/* Workflow Gate Guide Modal */}
        <ModalTransition>
          {gateModalOpen ? (
            <Modal onClose={() => setGateModalOpen(false)}>
              <ModalHeader>
                <ModalTitle>Workflow Gate Status (&lt;100ms Jira Expression)</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Inline space="space.100" alignBlock="center">
                    <Text weight="semibold">Status:</Text>
                    <Lozenge appearance={gate.attached ? 'success' : 'moved'}>
                      {gate.attached ? 'ATTACHED & ENFORCING' : 'NOT YET ATTACHED'}
                    </Lozenge>
                    <Text size="small">Project style: {gate.projectStyle || 'unknown'}</Text>
                  </Inline>
                  <Text>{gate.message}</Text>
                  <Heading size="xsmall">2-Step Attachment Guide</Heading>
                  {(gate.guideSteps || []).map((step, idx) => (
                    <Text key={idx}>
                      {idx + 1}. {step}
                    </Text>
                  ))}
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="primary" onClick={() => setGateModalOpen(false)}>
                  Got It
                </Button>
              </ModalFooter>
            </Modal>
          ) : null}
        </ModalTransition>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ProjectPage />
  </React.StrictMode>
);
