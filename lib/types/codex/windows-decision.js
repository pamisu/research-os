import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
// The script is constant. Project text is data, never PowerShell source.
export const dialog = String.raw `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$form = New-Object Windows.Forms.Form
$form.Text = 'Research OS · 研究者决定'
$form.Width = 620
$form.Height = 420
$form.StartPosition = 'CenterScreen'
$form.TopMost = $true
$form.Font = New-Object Drawing.Font('Microsoft YaHei UI', 10)
function Add-Control($type, $label, $x, $y, $w, $h) {
  $control = New-Object ("Windows.Forms." + $type)
  $control.SetBounds($x,$y,$w,$h)
  $control.Text = $label
  $form.Controls.Add($control)
  return $control
}
$title = Add-Control TextBox $env:ROS_DECISION_TITLE 16 12 568 72
$title.Multiline = $true
$title.Height = 72
$title.ReadOnly = $true
$title.ScrollBars = 'Vertical'
$title.Text = $env:ROS_DECISION_TITLE.Replace([string][char]10,[Environment]::NewLine)
$null = Add-Control Label '请选择操作' 16 98 240 26
$choice = Add-Control ComboBox '' 16 126 252 32
$choice.DropDownStyle = 'DropDownList'
$choice.Items.AddRange([object[]]@('推进阶段','回退阶段','记录裁决','撤回裁决'))
$choice.SelectedIndex = -1
$null = Add-Control Label '裁决编号（仅撤回时填写）' 292 98 290 26
$id = Add-Control TextBox '' 292 126 292 32
$id.Enabled = $false
$null = Add-Control Label '理由或裁决原话（推进阶段可留空）' 16 176 560 26
$note = Add-Control TextBox '' 16 204 568 32
$hint = Add-Control Label '回退只记录理由。长期约束请另记裁决。' 16 253 568 50
$submit = Add-Control Button '提交决定' 334 318 122 38
$submit.Enabled = $false
$cancel = Add-Control Button '取消' 468 318 116 38
$cancel.DialogResult = 'Cancel'
$form.CancelButton = $cancel
$choice.add_SelectedIndexChanged({
  $id.Enabled = $choice.SelectedIndex -eq 3
  $id.Clear()
  $note.Clear()
  $submit.Enabled = $choice.SelectedIndex -ge 0
})
$submit.add_Click({
  if ($id.Enabled -and $id.Text.Trim() -notmatch '^r-[0-9]{1,6}$') {
    $hint.Text = '请填写要撤回的裁决编号，例如 r-003。'
  } elseif ($choice.SelectedIndex -gt 0 -and !$note.Text.Trim()) {
    $hint.Text = '请填写理由或裁决原话。'
  } elseif ($id.Enabled -and $note.Text.Trim().Length -lt 4) {
    $hint.Text = '请写明撤回原因，至少四个字。'
  } else {
    $form.DialogResult = 'OK'
  }
})
try {
  if ($form.ShowDialog() -eq 'OK') {
    @{choice=$choice.SelectedItem; ruling_id=$id.Text; note=$note.Text} | ConvertTo-Json -Compress
  }
} finally { $form.Dispose() }
`;
export async function windowsDecision(title, signal) {
    if (process.platform !== 'win32' || !process.env.SystemRoot)
        throw Error('Windows 窗口只适用于本机 Windows 会话。未修改项目。');
    const exe = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const args = ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', Buffer.from(dialog, 'utf16le').toString('base64')];
    const { stdout } = await promisify(execFile)(exe, args, {
        signal, windowsHide: true, env: { ...process.env, ROS_DECISION_TITLE: title },
    }).catch(() => { throw Error('研究者窗口未能完成操作。未修改项目。'); });
    signal.throwIfAborted();
    if (!stdout.trim())
        throw Error('窗口已关闭，未提交决定。未修改项目。');
    return JSON.parse(stdout);
}
