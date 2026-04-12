import { useEffect, useMemo, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000'
const ADMIN_KEY_FROM_ENV = import.meta.env.VITE_ADMIN_KEY || ''
const PROFILES = ['general', 'kids', 'hypertension', 'diabetes']
const VIEW_MODES = {
  ANALYZER: 'analyzer',
  CONTRIBUTIONS: 'contributions',
  ADMIN: 'admin',
}

function categoryTone(category = '') {
  const value = String(category).toLowerCase()
  if (value.includes('high')) return 'tone-high'
  if (value.includes('moderate')) return 'tone-moderate'
  return 'tone-safe'
}

function riskTone(risk = '') {
  const value = String(risk).toLowerCase()
  if (value === 'high') return 'risk-high'
  if (value === 'medium') return 'risk-medium'
  if (value === 'low') return 'risk-low'
  return 'risk-unknown'
}

function App() {
  const [activeView, setActiveView] = useState(VIEW_MODES.ANALYZER)
  const [profile, setProfile] = useState('general')
  const [textInput, setTextInput] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [modelMetrics, setModelMetrics] = useState(null)
  const [metricsError, setMetricsError] = useState('')
  const [detectedDraftRows, setDetectedDraftRows] = useState([])
  const [singleContribution, setSingleContribution] = useState({
    ingredient: '',
    risk: 'medium',
    function: '',
    code: '',
  })
  const [submissionMessage, setSubmissionMessage] = useState('')
  const [submissionError, setSubmissionError] = useState('')
  const [submissionLoading, setSubmissionLoading] = useState(false)
  const [adminKey, setAdminKey] = useState(ADMIN_KEY_FROM_ENV)
  const [adminStatusFilter, setAdminStatusFilter] = useState('pending')
  const [adminRows, setAdminRows] = useState([])
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [reviewDrafts, setReviewDrafts] = useState({})

  const hasResult = useMemo(() => !!result?.analysis, [result])
  const safety = result?.analysis?.safety_equation
  const unknownFromResult = useMemo(() => result?.analysis?.unknown_ingredients || [], [result])

  useEffect(() => {
    if (!unknownFromResult.length) {
      setDetectedDraftRows([])
      return
    }

    setDetectedDraftRows(
      unknownFromResult.map((name) => ({
        original_name: name,
        ingredient: name,
        risk: 'medium',
        function: '',
        code: '',
      })),
    )
  }, [unknownFromResult])

  useEffect(() => {
    const loadModelMetrics = async () => {
      try {
        setMetricsError('')
        const response = await fetch(`${API_BASE}/model-metrics`)
        const data = await response.json()
        if (!response.ok) throw new Error(data?.detail || 'Unable to load model metrics')
        setModelMetrics(data)
      } catch (err) {
        setMetricsError(String(err.message || err))
      }
    }
    loadModelMetrics()
  }, [])


  const handleAnalyzeText = async () => {
    if (!textInput.trim()) {
      setError('Please enter ingredient text first.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/analyze-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textInput, consumer_profile: profile }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Text analysis failed')
      setResult(data)
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyzeImage = async () => {
    if (!imageFile) {
      setError('Please select an image first.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', imageFile)
      form.append('consumer_profile', profile)

      const response = await fetch(`${API_BASE}/analyze-image`, {
        method: 'POST',
        body: form,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Image analysis failed')
      setResult(data)
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLoading(false)
    }
  }

  const updateDetectedDraft = (index, key, value) => {
    setDetectedDraftRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, [key]: value } : row)))
  }

  const submitDetectedEdits = async () => {
    if (!detectedDraftRows.length) {
      setSubmissionError('No detected ingredients available to submit.')
      return
    }

    const hasMissingRequired = detectedDraftRows.some(
      (row) => !String(row.ingredient || '').trim() || !String(row.risk || '').trim() || !String(row.function || '').trim(),
    )
    if (hasMissingRequired) {
      setSubmissionError('Please fill required fields: ingredient name, risk, and function for all rows.')
      return
    }

    setSubmissionLoading(true)
    setSubmissionError('')
    setSubmissionMessage('')
    try {
      const response = await fetch(`${API_BASE}/dataset/user-verified-entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: detectedDraftRows.map((row) => ({
            ingredient: String(row.ingredient || '').trim().toLowerCase(),
            risk: String(row.risk || '').trim().toLowerCase(),
            function: String(row.function || '').trim().toLowerCase(),
            code: String(row.code || '').trim().toLowerCase(),
          })),
          consumer_profile: profile,
          source: 'detected-edit',
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Submission failed')
      setSubmissionMessage(`Saved ${data.created} entries to dataset. Skipped ${data.skipped} duplicates.`)
    } catch (err) {
      setSubmissionError(String(err.message || err))
    } finally {
      setSubmissionLoading(false)
    }
  }

  const submitSingleContribution = async () => {
    const payload = {
      ingredient: String(singleContribution.ingredient || '').trim().toLowerCase(),
      risk: String(singleContribution.risk || '').trim().toLowerCase(),
      function: String(singleContribution.function || '').trim().toLowerCase(),
      code: String(singleContribution.code || '').trim().toLowerCase(),
    }

    if (!payload.ingredient || !payload.risk || !payload.function) {
      setSubmissionError('Please fill ingredient, risk, and function to submit one contribution.')
      return
    }

    setSubmissionLoading(true)
    setSubmissionError('')
    setSubmissionMessage('')
    try {
      const response = await fetch(`${API_BASE}/dataset/user-verified-entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: [payload],
          consumer_profile: profile,
          source: 'single-manual',
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Submission failed')
      setSubmissionMessage(`Saved ${data.created} entry to dataset. Skipped ${data.skipped} duplicate.`)
      setSingleContribution({ ingredient: '', risk: 'medium', function: '', code: '' })
    } catch (err) {
      setSubmissionError(String(err.message || err))
    } finally {
      setSubmissionLoading(false)
    }
  }

  const loadAdminRows = async () => {
    if (!adminKey.trim()) {
      setAdminError('Enter admin key to load review queue.')
      return
    }
    setAdminLoading(true)
    setAdminError('')
    try {
      const response = await fetch(
        `${API_BASE}/admin/unknown-entries?status=${encodeURIComponent(adminStatusFilter)}&admin_key=${encodeURIComponent(adminKey.trim())}`,
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Failed to load admin queue')
      setAdminRows(data.entries || [])
    } catch (err) {
      setAdminError(String(err.message || err))
    } finally {
      setAdminLoading(false)
    }
  }

  const setDraftValue = (entryId, key, value) => {
    setReviewDrafts((prev) => ({
      ...prev,
      [entryId]: {
        decision: 'approved',
        risk: 'medium',
        admin_name: 'admin',
        reviewer_note: '',
        code: '',
        function: '',
        ...(prev[entryId] || {}),
        [key]: value,
      },
    }))
  }

  const reviewEntry = async (entryId, forcedDecision = '') => {
    if (!adminKey.trim()) {
      setAdminError('Admin key is required.')
      return
    }

    const draft = {
      decision: 'approved',
      risk: 'medium',
      admin_name: 'admin',
      reviewer_note: '',
      code: '',
      function: '',
      ...(reviewDrafts[entryId] || {}),
    }

    if (forcedDecision) {
      draft.decision = forcedDecision
    }

    setAdminError('')
    try {
      const response = await fetch(
        `${API_BASE}/admin/unknown-entries/${encodeURIComponent(entryId)}/review?admin_key=${encodeURIComponent(adminKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft),
        },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data?.detail || 'Failed to submit review decision')
      await loadAdminRows()
    } catch (err) {
      setAdminError(String(err.message || err))
    }
  }

  return (
    <div className="page">
      <div className="container">
        <section className="hero">
          <div>
            <h1>Clinical Diet Label Intelligence</h1>
            <p className="subtitle">Doctor-friendly ingredient risk screening with evidence-backed safety insights for diet-focused care.</p>
            <div className="heroMeta">
              <span className="heroMetaChip">Evidence-first output</span>
              <span className="heroMetaChip">Profile-aware risk scoring</span>
              <span className="heroMetaChip">Nutrition treatment support</span>
            </div>
          </div>
          <div className="heroPill">Clinical Support UI</div>
        </section>

        <section className="viewTabs">
          <button
            className={`tabBtn ${activeView === VIEW_MODES.ANALYZER ? 'tabActive' : ''}`}
            onClick={() => setActiveView(VIEW_MODES.ANALYZER)}
          >
            Clinical Analyzer
          </button>
          <button
            className={`tabBtn ${activeView === VIEW_MODES.CONTRIBUTIONS ? 'tabActive' : ''}`}
            onClick={() => setActiveView(VIEW_MODES.CONTRIBUTIONS)}
          >
            Diet Dataset Curation
          </button>
          <button
            className={`tabBtn ${activeView === VIEW_MODES.ADMIN ? 'tabActive' : ''}`}
            onClick={() => setActiveView(VIEW_MODES.ADMIN)}
          >
            Clinical Admin Review
          </button>
        </section>

        {activeView === VIEW_MODES.ANALYZER && (
          <>
            <section className="gridTwo">
          <div className="card inputCard">
            <h3>Clinical Intake</h3>
            <label>Patient Profile</label>
            <select value={profile} onChange={(event) => setProfile(event.target.value)}>
              {PROFILES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <div className="splitAction">
              <div>
                <h4>Analyze Diet Label Text</h4>
                <textarea
                  rows={6}
                  placeholder="Paste ingredient panel text from diet product"
                  value={textInput}
                  onChange={(event) => setTextInput(event.target.value)}
                />
                <button onClick={handleAnalyzeText} disabled={loading}>
                  {loading ? 'Analyzing...' : 'Run Text Analysis'}
                </button>
              </div>

              <div>
                <h4>Analyze Diet Label Image</h4>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => setImageFile(event.target.files?.[0] || null)}
                />
                <button onClick={handleAnalyzeImage} disabled={loading}>
                  {loading ? 'Analyzing...' : 'Run Image Analysis'}
                </button>
              </div>
            </div>
          </div>

          <div className="card quickCard">
            <h3>Clinical Summary</h3>
            {hasResult ? (
              <div className="metricsGrid">
                <div className="metricBox">
                  <span>Category</span>
                  <strong className={`categoryBadge ${categoryTone(result.analysis.category)}`}>
                    {result.analysis.category}
                  </strong>
                </div>
                <div className="metricBox">
                  <span>Safety Index</span>
                  <strong>{result.analysis.safety_index}</strong>
                </div>
                <div className="metricBox">
                  <span>Weighted Score</span>
                  <strong>{result.analysis.weighted_score}</strong>
                </div>
                <div className="metricBox">
                  <span>Unknown</span>
                  <strong>{result.analysis.unknown_count}</strong>
                </div>
                <div className="metricBox">
                  <span>Model Confidence</span>
                  <strong>{result.analysis?.confidence_summary?.confidence_level || 'unavailable'}</strong>
                </div>
                <div className="metricBox metricWide">
                  <span>Consumption Decision</span>
                  <strong className={result.analysis.safe_to_consume ? 'decisionYes' : 'decisionNo'}>
                    {result.analysis.consumption_status}
                  </strong>
                </div>
                <div className="metricBox metricWide">
                  <span>Inference Backend</span>
                  <strong>{result.analysis?.model_backend || 'classic'}</strong>
                </div>
              </div>
            ) : (
              <p className="emptyText">Run text or image analysis to generate a clinical summary.</p>
            )}
          </div>
            </section>

            <section className="card modelCard">
          <h3>Model Performance Dashboard</h3>
          {metricsError && <p className="emptyText">{metricsError}</p>}
          {modelMetrics?.available ? (
            <>
              <p><strong>Selected model:</strong> {modelMetrics.selected_model}</p>
              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Test Weighted F1</th>
                      <th>Test Macro F1</th>
                      <th>Accuracy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(modelMetrics.leaderboard || []).map((row) => (
                      <tr key={row.model}>
                        <td>{row.model}</td>
                        <td>{Number(row.test_f1_weighted || 0).toFixed(4)}</td>
                        <td>{Number(row.test_f1_macro || 0).toFixed(4)}</td>
                        <td>{Number(row.test_accuracy || 0).toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="emptyText">Train models to view performance leaderboard metrics.</p>
          )}
            </section>

            {error && <div className="error">{error}</div>}

            {result && (
          <div className="card">
            <h3>Clinical Report</h3>
            {result.ocr_text && (
              <div>
                <strong>Extracted Label Text:</strong>
                <p className="mono">{result.ocr_text}</p>
              </div>
            )}

            <div>
              <strong>Detected Ingredients:</strong>
              <ul className="ingredientList">
                {(result.ingredients || []).map((item) => (
                  <li className="ingredientChip" key={item}>{item}</li>
                ))}
              </ul>
            </div>

            {hasResult ? (
              <>
                {safety && (
                  <div className="equationBox">
                    <h4>Clinical Risk Equation</h4>
                    <p className="mono">{safety.equation}</p>
                    <p>
                      <strong>Final Risk:</strong> {safety.final_risk} · <strong>Safety%:</strong> {safety.safety_percent}
                    </p>
                    <p>
                      <strong>Risk Load:</strong> {safety.components?.risk_load} · <strong>Uncertainty:</strong> {safety.components?.uncertainty} · <strong>Profile Multiplier:</strong> {safety.components?.profile_multiplier}
                    </p>
                  </div>
                )}

                {result.analysis?.diagnostics && (
                  <div className="diagnosticsGrid">
                    <div className="equationBox">
                      <h4>Clinical Rationale</h4>
                      <ul>
                        {(result.analysis.diagnostics.reasons || []).map((reason, idx) => (
                          <li key={`reason-${idx}`}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="equationBox">
                      <h4>Diet Recommendations</h4>
                      <ul>
                        {(result.analysis.diagnostics.recommendations || []).map((item, idx) => (
                          <li key={`rec-${idx}`}>{item}</li>
                        ))}
                      </ul>
                      <h4>Top Alert Drivers</h4>
                      <ul>
                        {(result.analysis.diagnostics.top_alerts || []).map((alert) => (
                          <li key={alert.tag}>{alert.tag} ({alert.count})</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <h4>Ingredient Risk Table</h4>
                <div className="tableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Ingredient</th>
                        <th>Risk</th>
                        <th>Score</th>
                        <th>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(result.analysis.details || []).map((row, idx) => (
                        <tr key={`${row.ingredient}-${idx}`}>
                          <td>{row.ingredient}</td>
                          <td>
                            <span className={`riskBadge ${riskTone(row.risk)}`}>{row.risk}</span>
                          </td>
                          <td>{row.score}</td>
                          <td>{row.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h4>Compound-Disease Evidence</h4>
                <div className="tableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Compound</th>
                        <th>Code</th>
                        <th>Risk</th>
                        <th>Related Diseases</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(result.analysis.compound_disease_map || []).map((row, idx) => (
                        <tr key={`${row.compound}-${idx}`}>
                          <td>{row.compound}</td>
                          <td>{row.code || '-'}</td>
                          <td>
                            <span className={`riskBadge ${riskTone(row.risk)}`}>{row.risk || 'unknown'}</span>
                          </td>
                          <td>
                            <div className="diseaseChipList">
                              {(row.related_diseases || []).map((disease) => (
                                <span key={`${row.compound}-${disease}`} className="diseaseChip">{disease}</span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p>No analysis result available for this input.</p>
            )}
          </div>
            )}

          </>
        )}

        {activeView === VIEW_MODES.CONTRIBUTIONS && (
          <section className="card">
            <h3>Diet Dataset Curation</h3>
            <p className="emptyText">Edit unknown ingredients from analysis and submit validated nutrition metadata for model improvement.</p>

            <div className="equationBox">
              <h4>Submit Single Clinical Contribution</h4>
              <p className="emptyText">Add one verified ingredient record to strengthen future predictions.</p>
              <div className="adminGrid">
                <input
                  type="text"
                  placeholder="Ingredient name *"
                  value={singleContribution.ingredient}
                  onChange={(event) => setSingleContribution((prev) => ({ ...prev, ingredient: event.target.value }))}
                />
                <select
                  value={singleContribution.risk}
                  onChange={(event) => setSingleContribution((prev) => ({ ...prev, risk: event.target.value }))}
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                </select>
                <input
                  type="text"
                  placeholder="Function * (e.g. preservative)"
                  value={singleContribution.function}
                  onChange={(event) => setSingleContribution((prev) => ({ ...prev, function: event.target.value }))}
                />
                <input
                  type="text"
                  placeholder="Code (optional, e.g. e330)"
                  value={singleContribution.code}
                  onChange={(event) => setSingleContribution((prev) => ({ ...prev, code: event.target.value }))}
                />
              </div>
              <button onClick={submitSingleContribution} disabled={submissionLoading}>
                {submissionLoading ? 'Saving...' : 'Submit One Entry'}
              </button>
            </div>

            {!detectedDraftRows.length ? (
              <p className="emptyText">Run analysis first, then return here to curate detected unknown ingredients.</p>
            ) : (
              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Detected Name</th>
                      <th>Editable Ingredient *</th>
                      <th>Risk *</th>
                      <th>Function *</th>
                      <th>Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detectedDraftRows.map((row, index) => (
                      <tr key={`${row.original_name}-${index}`}>
                        <td>{row.original_name}</td>
                        <td>
                          <input
                            type="text"
                            value={row.ingredient}
                            onChange={(event) => updateDetectedDraft(index, 'ingredient', event.target.value)}
                          />
                        </td>
                        <td>
                          <select value={row.risk} onChange={(event) => updateDetectedDraft(index, 'risk', event.target.value)}>
                            <option value="low">low</option>
                            <option value="medium">medium</option>
                            <option value="high">high</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="e.g. preservative"
                            value={row.function}
                            onChange={(event) => updateDetectedDraft(index, 'function', event.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="e.g. e330"
                            value={row.code}
                            onChange={(event) => updateDetectedDraft(index, 'code', event.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button onClick={submitDetectedEdits} disabled={submissionLoading || !detectedDraftRows.length}>
              {submissionLoading ? 'Saving...' : 'Save Curated Entries'}
            </button>

            {submissionMessage && <div className="success">{submissionMessage}</div>}
            {submissionError && <div className="error">{submissionError}</div>}
          </section>
        )}

        {activeView === VIEW_MODES.ADMIN && (
          <section className="card">
            <h3>Clinical Admin Review Queue</h3>
            <p className="emptyText">Review pending ingredient submissions, then approve or reject with validated risk context.</p>

            <div className="adminControls">
              <input
                type="password"
                placeholder="Admin key"
                value={adminKey}
                onChange={(event) => setAdminKey(event.target.value)}
              />
              <select value={adminStatusFilter} onChange={(event) => setAdminStatusFilter(event.target.value)}>
                <option value="pending">pending</option>
                <option value="reviewed">reviewed</option>
                <option value="all">all</option>
              </select>
              <button onClick={loadAdminRows} disabled={adminLoading}>
                {adminLoading ? 'Loading...' : 'Load Queue'}
              </button>
            </div>

            {adminError && <div className="error">{adminError}</div>}

            {!adminRows.length ? (
              <p className="emptyText">No entries available for selected status.</p>
            ) : (
              <div className="adminQueue">
                {adminRows.map((entry) => {
                  const draft = {
                    decision: 'approved',
                    risk: 'medium',
                    admin_name: 'admin',
                    reviewer_note: '',
                    code: '',
                    function: '',
                    ...(reviewDrafts[entry.id] || {}),
                  }

                  const isPending = entry.status === 'pending'

                  return (
                    <div className="equationBox" key={entry.id}>
                      <p><strong>Ingredient:</strong> {entry.ingredient}</p>
                      <p><strong>Submitted:</strong> {entry.submitted_at}</p>
                      <p><strong>Profile:</strong> {entry.consumer_profile}</p>
                      <p><strong>Status:</strong> {entry.status}</p>

                      {isPending ? (
                        <>
                          <div className="adminGrid">
                            <select value={draft.decision} onChange={(event) => setDraftValue(entry.id, 'decision', event.target.value)}>
                              <option value="approved">approved</option>
                              <option value="rejected">rejected</option>
                            </select>
                            <select value={draft.risk} onChange={(event) => setDraftValue(entry.id, 'risk', event.target.value)}>
                              <option value="low">low</option>
                              <option value="medium">medium</option>
                              <option value="high">high</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Code (optional, e.g. e330)"
                              value={draft.code}
                              onChange={(event) => setDraftValue(entry.id, 'code', event.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Function (optional)"
                              value={draft.function}
                              onChange={(event) => setDraftValue(entry.id, 'function', event.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Admin name"
                              value={draft.admin_name}
                              onChange={(event) => setDraftValue(entry.id, 'admin_name', event.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Review note"
                              value={draft.reviewer_note}
                              onChange={(event) => setDraftValue(entry.id, 'reviewer_note', event.target.value)}
                            />
                          </div>
                          <div className="adminActions">
                            <button onClick={() => reviewEntry(entry.id)}>Save Decision</button>
                            <button onClick={() => reviewEntry(entry.id, 'rejected')} className="secondaryBtn">Quick Reject</button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p><strong>Reviewed at:</strong> {entry.reviewed_at || '-'}</p>
                          <p><strong>Decision:</strong> {entry.status}</p>
                          <p><strong>Assigned Risk:</strong> {entry.assigned_risk || '-'}</p>
                          <p><strong>Admin:</strong> {entry.admin_name || '-'}</p>
                          <p><strong>Note:</strong> {entry.reviewer_note || '-'}</p>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

export default App
