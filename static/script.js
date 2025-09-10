const fileInput = document.getElementById('transcriptFile');
const transcriptText = document.getElementById('transcriptText');
const promptInput = document.getElementById('promptInput');
const generateBtn = document.getElementById('generateBtn');
const summarizeStatus = document.getElementById('summarizeStatus');
const summaryArea = document.getElementById('summaryArea');

const recipientsInput = document.getElementById('recipientsInput');
const subjectInput = document.getElementById('subjectInput');
const shareBtn = document.getElementById('shareBtn');
const shareStatus = document.getElementById('shareStatus');
const summaryPreview = document.getElementById('summaryPreview');

// New UI elements
const editorTab = document.getElementById('editorTab');
const previewTab = document.getElementById('previewTab');
const editorPanel = document.getElementById('editorPanel');
const previewPanel = document.getElementById('previewPanel');
const recipientsChips = document.getElementById('recipientsChips');
const dropzone = document.getElementById('dropzone');
const loader = document.getElementById('loader');
const snackbar = document.getElementById('snackbar');
const summaryCounts = document.getElementById('summaryCounts');
const clearAllBtn = document.getElementById('clearAllBtn');
const clearFileBtn = document.getElementById('clearFileBtn');
// Removed openDemoBtn since app-bar actions were removed

function showLoader(show) {
  if (!loader) return;
  loader.classList.toggle('hidden', !show);
}

function showSnackbar(text) {
  if (!snackbar) return;
  snackbar.textContent = text;
  snackbar.classList.add('show');
  setTimeout(() => snackbar.classList.remove('show'), 3000);
}

function addRipple(e) {
  const button = e.currentTarget;
  const circle = document.createElement('span');
  const diameter = Math.max(button.clientWidth, button.clientHeight);
  const radius = diameter / 2;
  circle.style.width = circle.style.height = `${diameter}px`;
  circle.style.left = `${e.clientX - button.getBoundingClientRect().left - radius}px`;
  circle.style.top = `${e.clientY - button.getBoundingClientRect().top - radius}px`;
  circle.classList.add('ripple');
  const ripple = button.getElementsByClassName('ripple')[0];
  if (ripple) ripple.remove();
  button.appendChild(circle);
}

[...document.querySelectorAll('.md-button, .icon-button')].forEach(btn => {
  btn.addEventListener('click', addRipple);
});

function setActiveTab(tab) {
  if (!editorTab || !previewTab) return;
  editorTab.classList.toggle('active', tab === 'editor');
  previewTab.classList.toggle('active', tab === 'preview');
  editorPanel.classList.toggle('active', tab === 'editor');
  previewPanel.classList.toggle('active', tab === 'preview');
}

if (editorTab && previewTab) {
  editorTab.addEventListener('click', () => setActiveTab('editor'));
  previewTab.addEventListener('click', () => { setActiveTab('preview'); renderPreview(); });
}

function parseEmailsFromChips() {
  const chips = [...recipientsChips.querySelectorAll('.chip')];
  return chips.map(chip => chip.dataset.email).filter(Boolean);
}

function addEmailChip(email) {
  const normalized = String(email || '').trim();
  if (!normalized) return;
  
  // Check if email already exists
  const existing = [...recipientsChips.querySelectorAll('.chip')];
  if (existing.some(chip => chip.dataset.email === normalized)) {
    showSnackbar('Email already added');
    return;
  }
  
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.dataset.email = normalized;
  chip.innerHTML = `${normalized} <button class="remove" title="Remove">×</button>`;
  chip.querySelector('.remove').addEventListener('click', () => chip.remove());
  
  // Insert before the input field
  const input = recipientsChips.querySelector('input');
  if (input) {
    recipientsChips.insertBefore(chip, input);
  } else {
    recipientsChips.appendChild(chip);
  }
}

function handleRecipientInput(e) {
  const val = e.target.value || '';
  if (e.key === 'Enter' || val.endsWith(',')) {
    const cleaned = val.replace(/,$/, '').trim();
    if (cleaned) addEmailChip(cleaned);
    e.target.value = '';
  }
}

// Create a visible input inside the chip container
function createChipInput() {
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Type email and press Enter';
  input.style.cssText = `
    border: none;
    background: transparent;
    color: var(--text);
    outline: none;
    flex: 1;
    min-width: 200px;
    font-size: 14px;
    padding: 4px 8px;
  `;
  input.addEventListener('keyup', handleRecipientInput);
  return input;
}

if (recipientsChips) {
  const chipInput = createChipInput();
  recipientsChips.appendChild(chipInput);
  
  recipientsChips.addEventListener('click', (e) => {
    if (e.target === recipientsChips) {
      chipInput.focus();
    }
  });
}

function updateCounts() {
  const text = summaryArea.value || '';
  const chars = text.length;
  const words = (text.match(/\S+/g) || []).length;
  summaryCounts.textContent = `${words} words • ${chars} chars`;
}

function readTranscriptFile() {
  return new Promise((resolve) => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });
}

if (dropzone) {
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer?.files?.length) {
      fileInput.files = e.dataTransfer.files;
      showSnackbar('File attached');
    }
  });
}

if (clearAllBtn) {
  clearAllBtn.addEventListener('click', () => {
    transcriptText.value = '';
    summaryArea.value = '';
    promptInput.value = '';
    recipientsChips.innerHTML = '';
    subjectInput.value = '';
    renderPreview();
    updateCounts();
    summarizeStatus.textContent = '';
    shareStatus.textContent = '';
  });
}

if (clearFileBtn) {
  clearFileBtn.addEventListener('click', () => {
    fileInput.value = '';
    showSnackbar('File cleared');
  });
}

// Demo button functionality removed with app-bar actions

generateBtn.addEventListener('click', async () => {
  summarizeStatus.textContent = 'Reading transcript...';
  shareStatus.textContent = '';

  const fileText = await readTranscriptFile();
  const pastedText = (transcriptText.value || '').trim();
  const transcript = pastedText || fileText;
  const prompt = (promptInput.value || '').trim();

  if (!transcript) {
    summarizeStatus.textContent = 'Please upload a .txt file or paste transcript text.';
    showSnackbar('No transcript provided');
    return;
  }

  summarizeStatus.textContent = 'Generating summary...';
  showLoader(true);
  try {
    const res = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript, prompt })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Unknown error');
    summaryArea.value = data.summary || '';
    summarizeStatus.textContent = 'Summary generated.';
    renderPreview();
    updateCounts();
    setActiveTab('preview');
    showSnackbar('Summary ready');
  } catch (err) {
    summarizeStatus.textContent = 'Error: ' + (err?.message || String(err));
    showSnackbar('Failed to generate summary');
  } finally {
    showLoader(false);
  }
});

shareBtn.addEventListener('click', async () => {
  shareStatus.textContent = 'Sending email...';

  const summary = (summaryArea.value || '').trim();
  const recipients = parseEmailsFromChips();
  const subject = (subjectInput.value || '').trim() || 'Meeting Summary';

  if (!summary) {
    shareStatus.textContent = 'Please generate or enter a summary first.';
    showSnackbar('Summary is empty');
    return;
  }
  if (!recipients.length) {
    shareStatus.textContent = 'Please add at least one recipient.';
    showSnackbar('No recipients');
    return;
  }

  showLoader(true);
  try {
    const res = await fetch('/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary, recipients: recipients.join(','), subject })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Unknown error');
    shareStatus.textContent = 'Email sent to: ' + (data.sent || []).join(', ');
    showSnackbar('Email sent');
  } catch (err) {
    shareStatus.textContent = 'Error: ' + (err?.message || String(err));
    showSnackbar('Failed to send email');
  } finally {
    showLoader(false);
  }
});

function renderPreview() {
  try {
    const md = summaryArea.value || '';
    const html = window.DOMPurify ? window.DOMPurify.sanitize(window.marked.parse(md)) : window.marked.parse(md);
    summaryPreview.innerHTML = html;
  } catch (_) {
    summaryPreview.textContent = '';
  }
}

summaryArea.addEventListener('input', () => { renderPreview(); updateCounts(); });

// Initialize
setActiveTab('editor');
renderPreview();
updateCounts();


