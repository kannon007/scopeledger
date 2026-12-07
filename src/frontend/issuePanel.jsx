import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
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
  Tag,
  TagGroup,
  Text,
  TextArea,
  Textfield,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';

const evidenceBoxStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.100',
  padding: 'space.150'
});

const pricingBoxStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border.warning',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.100',
  padding: 'space.150'
});

function formatUsd(cents) {
  const num = Number(cents || 0) / 100;
  return '$' + num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
}

function verdictBadge(status) {
  switch (status) {
    case 'IN_SCOPE':
      return <Lozenge appearance="success">IN SCOPE</Lozenge>;
    case 'CO_APPROVED':
      return <Lozenge appearance="success">CO APPROVED</Lozenge>;
    case 'WAIVED':
      return <Lozenge appearance="moved">WAIVED</Lozenge>;
    case 'QUOTA_EXCEEDED':
      return <Lozenge appearance="removed">QUOTA FULL</Lozenge>;
    case 'EXCLUSION_HIT':
      return <Lozenge appearance="removed">EXCLUSION HIT</Lozenge>;
    case 'STALE_REAUDIT_REQUIRED':
      return <Lozenge appearance="removed">EDITED — RE-AUDIT REQUIRED</Lozenge>;
    case 'INSUFFICIENT_DETAIL':
      return <Lozenge appearance="inprogress">INSUFFICIENT DETAIL</Lozenge>;
    case 'UNMAPPED_DRIFT':
      return <Lozenge appearance="removed">UNMAPPED DRIFT</Lozenge>;
    default:
      return <Lozenge appearance="default">UNAUDITED</Lozenge>;
  }
}

const ALLOWED_STATUSES = new Set(['IN_SCOPE', 'CO_APPROVED', 'WAIVED']);

const IssuePanel = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Pricing controls
  const [selectedRole, setSelectedRole] = useState('');
  const [hoursInput, setHoursInput] = useState('16');
  const [bufferInput, setBufferInput] = useState('15');

  // Waiver Modal
  const [waiverOpen, setWaiverOpen] = useState(false);
  const [waiverReason, setWaiverReason] = useState('');

  // PM Override Modal
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideClauseId, setOverrideClauseId] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  // Client Email Brief Modal
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const loadPanel = useCallback(async () => {
    try {
      setError(null);
      const res = await invoke('getIssuePanelData');
      setData(res);
      if (res?.estimate) {
        setSelectedRole(res.estimate.roleName || 'Senior Engineer');
        setHoursInput(String(res.estimate.estimatedHours || 16));
        setBufferInput(String(res.estimate.riskBufferPct ?? 15));
      } else if (res?.activeCo) {
        setSelectedRole(res.activeCo.role_name || 'Senior Engineer');
        setHoursInput(String(res.activeCo.estimated_hours || 16));
        setBufferInput(String(res.activeCo.risk_buffer_pct ?? 15));
      }
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPanel();
  }, [loadPanel]);

  const handleAudit = async () => {
    setBusy('audit');
    setError(null);
    setNotice(null);
    try {
      await invoke('auditIssue', { requestedUnits: 1 });
      setNotice('Scope audit refreshed and synced to Jira workflow gate.');
      await loadPanel();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy('');
    }
  };

  const roleOptions = (data?.roleOptions || []).map((r) => ({
    label: `${r.roleName} (${formatUsd(r.rateCents)}/hr)`,
    value: r.roleName,
    rateCents: r.rateCents
  }));

  const currentRoleObj =
    (data?.roleOptions || []).find((r) => r.roleName === selectedRole) ||
    (data?.roleOptions || [])[0] || { roleName: 'Senior Engineer', rateCents: 18000 };

  const numericHours = Math.max(0.5, Number(hoursInput || 16));
  const numericBuffer = Math.max(0, Math.min(100, Number(bufferInput || 15)));
  const computedTotalCents = Math.round(
    numericHours * currentRoleObj.rateCents * (100 + numericBuffer) / 100
  );

  const handleGenerateCo = async () => {
    setBusy('generateCo');
    setError(null);
    setNotice(null);
    try {
      const co = await invoke('generateChangeOrder', {
        roleName: currentRoleObj.roleName,
        rateCents: currentRoleObj.rateCents,
        estimatedHours: numericHours,
        riskBufferPct: numericBuffer,
        addedUnits: 1
      });
      setNotice(`Generated Confluence Change Order #${co.co_number} (${formatUsd(co.total_cents)}).`);
      await loadPanel();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy('');
    }
  };

  const handleApproveCo = async () => {
    const coNumber = data?.activeCo?.co_number;
    if (!coNumber) return;
    setBusy('approveCo');
    setError(null);
    setNotice(null);
    try {
      await invoke('approveChangeOrder', { coNumber });
      setNotice(`Change Order #${coNumber} marked CLIENT APPROVED. Jira workflow gate unlocked!`);
      await loadPanel();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy('');
    }
  };

  const handleSubmitWaiver = async () => {
    setBusy('waiver');
    setError(null);
    setNotice(null);
    try {
      const wv = await invoke('applyGoodwillWaiver', {
        waiverReason,
        roleName: currentRoleObj.roleName,
        rateCents: currentRoleObj.rateCents,
        estimatedHours: numericHours,
        riskBufferPct: numericBuffer
      });
      setWaiverOpen(false);
      setWaiverReason('');
      setNotice(`Goodwill Waiver #${wv.co_number} recorded (${formatUsd(wv.total_cents)}). Gate unlocked!`);
      await loadPanel();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy('');
    }
  };

  const handleSubmitOverride = async () => {
    setBusy('override');
    setError(null);
    setNotice(null);
    try {
      await invoke('overrideIssueVerdict', {
        clauseId: overrideClauseId || null,
        reason: overrideReason
      });
      setOverrideOpen(false);
      setOverrideClauseId('');
      setOverrideReason('');
      setNotice('PM Override recorded as IN_SCOPE and audited in Jira comments. Gate unlocked!');
      await loadPanel();
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy('');
    }
  };

  if (loading) {
    return (
      <Box padding="space.150">
        <Inline space="space.100" alignBlock="center">
          <Spinner size="small" />
          <Text>Checking SOW boundary...</Text>
        </Inline>
      </Box>
    );
  }

  const audit = data?.audit;
  const contract = data?.contract;
  const matchedClause = data?.matchedClause;
  const activeCo = data?.activeCo;
  const clientEmailBrief = data?.clientEmailBrief;
  const estimate = data?.estimate;
  const enforcementMode = contract?.enforcement_mode || 'HARD_GATE';
  const isProjectAdmin = data?.permissions?.isProjectAdmin !== false;
  const status = audit?.verdict_status || 'UNAUDITED';
  const isAllowed = ALLOWED_STATUSES.has(status);
  const isBlocked = Boolean(contract) && !isAllowed;
  const overrideClauseOptions = [
    { label: 'No specific clause (Manual IN_SCOPE approval)', value: '' },
    ...(data?.clauses || [])
      .filter((c) => c.clause_type !== 'EXCLUSION')
      .map((c) => ({
        label: `${c.clause_code} — ${c.title} (${c.clause_type})`,
        value: c.id
      }))
  ];

  return (
    <Box padding="space.100">
      <Stack space="space.150">
        {/* Status Header */}
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Inline space="space.100" alignBlock="center">
            {verdictBadge(status)}
            <Text size="small" weight="semibold">
              {isAllowed
                ? 'Allowed into In Progress'
                : enforcementMode === 'ADVISORY'
                  ? 'Advisory Warning (In Progress Allowed)'
                  : 'Blocked from In Progress'}
            </Text>
          </Inline>
          <LoadingButton
            appearance="subtle"
            isLoading={busy === 'audit'}
            onClick={handleAudit}
          >
            Audit Scope
          </LoadingButton>
        </Inline>

        {error ? (
          <SectionMessage appearance="error">
            <Text>{error}</Text>
          </SectionMessage>
        ) : null}

        {notice ? (
          <SectionMessage appearance="confirmation">
            <Text>{notice}</Text>
          </SectionMessage>
        ) : null}

        {!contract ? (
          <SectionMessage appearance="information" title="No Locked SOW">
            <Text>
              Open the ScopeLedger project page in the left sidebar to lock a Confluence SOW or run
              &ldquo;Seed Agency Demo&rdquo;.
            </Text>
          </SectionMessage>
        ) : (
          <>
            {/* Contract Evidence Box */}
            <Box xcss={evidenceBoxStyle}>
              <Stack space="space.100">
                <Inline spread="space-between" alignBlock="center">
                  <Text weight="bold">
                    {audit?.clause_code ? `Clause ${audit.clause_code}` : 'SOW Contract Check'}
                  </Text>
                  <Link href={contract.confluence_url} openNewTab>
                    View SOW (v{contract.locked_version})
                  </Link>
                </Inline>

                <Text>{audit?.verdict_summary || 'Click Audit Scope to verify against SOW.'}</Text>

                {audit?.matched_excerpt ? (
                  <Text size="small">&ldquo;{audit.matched_excerpt}&rdquo;</Text>
                ) : null}

                {matchedClause && matchedClause.clause_type === 'QUOTA' ? (
                  <Stack space="space.050">
                    <Text size="small" weight="semibold">
                      Quota Consumption: {matchedClause.used_units} / {matchedClause.quota_limit}
                      {String(matchedClause.unit_type || 'COUNT').toUpperCase() === 'HOURS' ? ' hrs' : ''} used
                    </Text>
                    <ProgressBar
                      appearance={
                        matchedClause.used_units >= matchedClause.quota_limit ? 'inverse' : 'success'
                      }
                      value={
                        matchedClause.quota_limit > 0
                          ? Math.min(1, matchedClause.used_units / matchedClause.quota_limit)
                          : 1
                      }
                      ariaLabel="Clause quota usage"
                    />
                  </Stack>
                ) : null}
              </Stack>
            </Box>

            {/* Active CO / Waiver Link */}
            {activeCo ? (
              <SectionMessage
                appearance={activeCo.status === 'APPROVED' || activeCo.status === 'WAIVED' ? 'confirmation' : 'information'}
                title={
                  activeCo.order_type === 'WAIVER'
                    ? `Goodwill Waiver #${activeCo.co_number} (${formatUsd(activeCo.total_cents)})`
                    : `Change Order #${activeCo.co_number} — ${activeCo.status} (${formatUsd(activeCo.total_cents)})`
                }
              >
                <Stack space="space.075">
                  {activeCo.confluence_url ? (
                    <Link href={activeCo.confluence_url} openNewTab>
                      Open Confluence Change Order Document
                    </Link>
                  ) : null}
                  {activeCo.waiver_reason ? (
                    <Text>Justification: {activeCo.waiver_reason}</Text>
                  ) : null}
                  {activeCo.order_type === 'PAID_CO' && activeCo.status === 'DRAFT' ? (
                    <Stack space="space.050">
                      <ButtonGroup>
                        <LoadingButton
                          appearance="primary"
                          isDisabled={!isProjectAdmin}
                          isLoading={busy === 'approveCo'}
                          onClick={handleApproveCo}
                        >
                          Mark Client Approved &amp; Unlock
                        </LoadingButton>
                        {clientEmailBrief ? (
                          <Button appearance="default" onClick={() => setEmailModalOpen(true)}>
                            Client Email Brief
                          </Button>
                        ) : null}
                      </ButtonGroup>
                      {!isProjectAdmin ? (
                        <Text size="small">Project Admin role required to approve &amp; unlock.</Text>
                      ) : null}
                    </Stack>
                  ) : clientEmailBrief ? (
                    <Inline>
                      <Button appearance="subtle" onClick={() => setEmailModalOpen(true)}>
                        Client Email Brief
                      </Button>
                    </Inline>
                  ) : null}
                </Stack>
              </SectionMessage>
            ) : null}

            {/* Pricing & Commercial Recovery Section (expanded when blocked) */}
            {isBlocked && status !== 'INSUFFICIENT_DETAIL' ? (
              <Box xcss={pricingBoxStyle}>
                <Stack space="space.125">
                  <Heading size="xsmall">Commercial Change Order Estimator (P75)</Heading>

                  {estimate?.basisSummary ? (
                    <Text size="small">Basis: {estimate.basisSummary}</Text>
                  ) : null}

                  {estimate?.referenceIssues?.length > 0 ? (
                    <TagGroup label="Historical reference closed issues">
                      {estimate.referenceIssues.map((ref) => (
                        <Tag key={ref.key} text={`${ref.key} (${ref.hours}h)`} color="blueLight" />
                      ))}
                    </TagGroup>
                  ) : null}

                  <Stack space="space.075">
                    <Label labelFor="co-role">Role &amp; Rate Card</Label>
                    <Select
                      inputId="co-role"
                      options={roleOptions}
                      value={roleOptions.find((o) => o.value === selectedRole) || roleOptions[0] || null}
                      onChange={(opt) => setSelectedRole(opt?.value || '')}
                    />
                  </Stack>

                  <Inline space="space.150">
                    <Stack space="space.050">
                      <Label labelFor="co-hours">Est. Hours (P75)</Label>
                      <Textfield
                        id="co-hours"
                        value={hoursInput}
                        onChange={(e) => setHoursInput(e.target.value)}
                      />
                    </Stack>
                    <Stack space="space.050">
                      <Label labelFor="co-buffer">Risk Buffer (%)</Label>
                      <Textfield
                        id="co-buffer"
                        value={bufferInput}
                        onChange={(e) => setBufferInput(e.target.value)}
                      />
                    </Stack>
                  </Inline>

                  <Inline spread="space-between" alignBlock="center">
                    <Text weight="semibold">Estimated Change Order Quote:</Text>
                    <Heading size="medium">{formatUsd(computedTotalCents)}</Heading>
                  </Inline>

                  <ButtonGroup>
                    <LoadingButton
                      appearance="primary"
                      isLoading={busy === 'generateCo'}
                      onClick={handleGenerateCo}
                    >
                      {activeCo?.order_type === 'PAID_CO' && activeCo?.status === 'DRAFT'
                        ? `Update ${activeCo.co_number}`
                        : 'Generate Change Order'}
                    </LoadingButton>
                    <Button
                      appearance="default"
                      isDisabled={!isProjectAdmin}
                      onClick={() => setWaiverOpen(true)}
                    >
                      Goodwill Waiver
                    </Button>
                    <Button
                      appearance="subtle"
                      isDisabled={!isProjectAdmin}
                      onClick={() => setOverrideOpen(true)}
                    >
                      PM Override
                    </Button>
                  </ButtonGroup>
                  {!isProjectAdmin ? (
                    <Text size="small">
                      You can draft a Change Order quote for review. A Project Administrator is required to approve, waive, or override the gate.
                    </Text>
                  ) : null}
                </Stack>
              </Box>
            ) : null}
          </>
        )}

        {/* Goodwill Waiver Modal */}
        <ModalTransition>
          {waiverOpen ? (
            <Modal onClose={() => setWaiverOpen(false)}>
              <ModalHeader>
                <ModalTitle>Record Goodwill Waiver ({formatUsd(computedTotalCents)})</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Text>
                    Waiving this scope creep unlocks the Jira workflow gate immediately and records{' '}
                    {formatUsd(computedTotalCents)} in the project&rsquo;s Waived Goodwill Value ledger.
                  </Text>
                  <Label labelFor="waiver-reason">Commercial Justification (required)</Label>
                  <TextArea
                    id="waiver-reason"
                    placeholder="e.g., Strategic Q4 enterprise renewal concession approved by Account Executive."
                    value={waiverReason}
                    onChange={(e) => setWaiverReason(e.target.value)}
                  />
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="subtle" onClick={() => setWaiverOpen(false)}>
                  Cancel
                </Button>
                <LoadingButton
                  appearance="warning"
                  isLoading={busy === 'waiver'}
                  isDisabled={waiverReason.trim().length < 5}
                  onClick={handleSubmitWaiver}
                >
                  Approve Goodwill Waiver
                </LoadingButton>
              </ModalFooter>
            </Modal>
          ) : null}
        </ModalTransition>

        {/* PM Override Modal */}
        <ModalTransition>
          {overrideOpen ? (
            <Modal onClose={() => setOverrideOpen(false)}>
              <ModalHeader>
                <ModalTitle>PM Override — Resolve False Positive</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Text>
                    Use PM Override when an issue is genuinely covered by the signed SOW (no Change Order or Goodwill Waiver required). Anti-tamper re-lock remains active if the issue is edited later.
                  </Text>
                  <Stack space="space.050">
                    <Label labelFor="override-clause">Map to SOW Clause (optional)</Label>
                    <Select
                      inputId="override-clause"
                      options={overrideClauseOptions}
                      value={overrideClauseOptions.find((o) => o.value === overrideClauseId) || overrideClauseOptions[0]}
                      onChange={(opt) => setOverrideClauseId(opt?.value || '')}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="override-reason">Override Justification (required)</Label>
                    <TextArea
                      id="override-reason"
                      placeholder="e.g., Covered under IN-01 core portal scope; mention of SSO was informational only."
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </Stack>
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="subtle" onClick={() => setOverrideOpen(false)}>
                  Cancel
                </Button>
                <LoadingButton
                  appearance="primary"
                  isLoading={busy === 'override'}
                  isDisabled={overrideReason.trim().length < 5}
                  onClick={handleSubmitOverride}
                >
                  Apply PM Override &amp; Unlock
                </LoadingButton>
              </ModalFooter>
            </Modal>
          ) : null}
        </ModalTransition>

        {/* Client Email Brief Modal */}
        <ModalTransition>
          {emailModalOpen && clientEmailBrief ? (
            <Modal onClose={() => setEmailModalOpen(false)}>
              <ModalHeader>
                <ModalTitle>Client Change Order Email Brief</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Text size="small">
                    Clients rarely log into Confluence. Copy this plain-English summary into Gmail, Slack, or DocuSign to request sign-off.
                  </Text>
                  <Stack space="space.050">
                    <Label labelFor="client-email-subject">Email Subject</Label>
                    <Textfield
                      id="client-email-subject"
                      isReadOnly
                      value={clientEmailBrief.subject}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="client-email-body">Email Body</Label>
                    <TextArea
                      id="client-email-body"
                      isReadOnly
                      minimumRows={10}
                      value={clientEmailBrief.body}
                    />
                  </Stack>
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="primary" onClick={() => setEmailModalOpen(false)}>
                  Done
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
    <IssuePanel />
  </React.StrictMode>
);
