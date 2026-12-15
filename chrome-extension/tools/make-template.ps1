# Generates the Excel templates (.xlsx) from tools/template-data.json.
# No Excel installation needed: it writes the xlsx (zip + XML) directly.
# Usage (from the repo): powershell -ExecutionPolicy Bypass -File chrome-extension\tools\make-template.ps1
# This file is ASCII only on purpose (Windows PowerShell 5.1 misreads UTF-8 without BOM).

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$data = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'template-data.json') -Raw -Encoding UTF8 | ConvertFrom-Json

function Esc([string]$s) {
  if ($null -eq $s) { return '' }
  return [System.Security.SecurityElement]::Escape($s)
}

function ColName([int]$i) {   # 1 -> A
  $s = ''
  while ($i -gt 0) { $m = ($i - 1) % 26; $s = [char](65 + $m) + $s; $i = [math]::Floor(($i - 1) / 26) }
  return $s
}

function Cell([int]$col, [int]$row, [string]$text, [int]$style) {
  if ([string]::IsNullOrEmpty($text)) {
    if ($style -gt 0) { return '<c r="' + (ColName $col) + $row + '" s="' + $style + '"/>' }
    return ''
  }
  $s = ''
  if ($style -gt 0) { $s = ' s="' + $style + '"' }
  return '<c r="' + (ColName $col) + $row + '" t="inlineStr"' + $s + '><is><t xml:space="preserve">' + (Esc $text) + '</t></is></c>'
}

function Row([int]$row, [string[]]$values, [int]$style) {
  $cells = ''
  for ($i = 0; $i -lt $values.Count; $i++) { $cells += Cell ($i + 1) $row $values[$i] $style }
  return '<row r="' + $row + '">' + $cells + '</row>'
}

$xmlHead = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
$ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'

function Add-Entry($zip, [string]$name, [string]$content) {
  $entry = $zip.CreateEntry($name)
  $stream = $entry.Open()
  $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($content)
  $stream.Write($bytes, 0, $bytes.Length)
  $stream.Close()
}

foreach ($f in $data.files) {
  # --- sheet 1: info
  $info = $xmlHead + '<worksheet ' + $ns + '><cols><col min="1" max="1" width="16" customWidth="1"/><col min="2" max="2" width="90" customWidth="1"/></cols><sheetData>'
  $info += '<row r="1">' + (Cell 1 1 $data.infoLabels[0] 1) + (Cell 2 1 $f.title 3) + '</row>'
  $info += '<row r="2">' + (Cell 1 2 $data.infoLabels[1] 1) + (Cell 2 2 $f.description 3) + '</row>'
  $info += '</sheetData></worksheet>'

  # --- sheet 2: questions
  $hdr = @($data.headers)
  $lastCol = ColName $hdr.Count
  $n = @($f.questions).Count
  $maxRow = [math]::Max(200, $n + 1)
  $q = $xmlHead + '<worksheet ' + $ns + '><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
  $q += '<cols><col min="1" max="1" width="60" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/><col min="3" max="3" width="8" customWidth="1"/><col min="4" max="4" width="16" customWidth="1"/><col min="5" max="5" width="9" customWidth="1"/><col min="6" max="' + $hdr.Count + '" width="26" customWidth="1"/></cols><sheetData>'
  $q += Row 1 $hdr 1
  $r = 2
  foreach ($item in $f.questions) {
    $vals = @($item.q, $item.type, $item.required, $item.max, $item.other) + @($item.choices)
    $cells = ''
    for ($i = 0; $i -lt $vals.Count; $i++) {
      $st = 3
      if ($i -ge 1 -and $i -le 4) { $st = 2 }
      $cells += Cell ($i + 1) $r ([string]$vals[$i]) $st
    }
    $q += '<row r="' + $r + '">' + $cells + '</row>'
    $r++
  }
  $q += '</sheetData>'
  $q += '<dataValidations count="2">'
  $q += '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="B2:B' + $maxRow + '"><formula1>"' + (Esc ($data.listTypes -join ',')) + '"</formula1></dataValidation>'
  $q += '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="C2:C' + $maxRow + ' E2:E' + $maxRow + '"><formula1>"O,X"</formula1></dataValidation>'
  $q += '</dataValidations></worksheet>'

  # --- sheet 3: guide
  $g = $xmlHead + '<worksheet ' + $ns + '><cols><col min="1" max="1" width="120" customWidth="1"/></cols><sheetData>'
  $gr = 1
  foreach ($line in $data.guide) {
    $st = 3
    if ($gr -eq 1) { $st = 1 }
    $g += '<row r="' + $gr + '">' + (Cell 1 $gr ([string]$line) $st) + '</row>'
    $gr++
  }
  $g += '</sheetData></worksheet>'

  $styles = $xmlHead + '<styleSheet ' + $ns + '>' +
    '<fonts count="2"><font><sz val="11"/><name val="Malgun Gothic"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Malgun Gothic"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF095A63"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '</cellXfs></styleSheet>'

  $ct = $xmlHead + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
  $rels = $xmlHead + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
  $wb = $xmlHead + '<workbook ' + $ns + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
    '<sheet name="' + (Esc $data.sheetInfo) + '" sheetId="1" r:id="rId1"/>' +
    '<sheet name="' + (Esc $data.sheetQuestions) + '" sheetId="2" r:id="rId2"/>' +
    '<sheet name="' + (Esc $data.sheetGuide) + '" sheetId="3" r:id="rId3"/></sheets></workbook>'
  $wbRels = $xmlHead + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>' +
    '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'

  $out = Join-Path $root $f.file
  if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out }
  $fs = [System.IO.File]::Open($out, [System.IO.FileMode]::CreateNew)
  $zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create)
  Add-Entry $zip '[Content_Types].xml' $ct
  Add-Entry $zip '_rels/.rels' $rels
  Add-Entry $zip 'xl/workbook.xml' $wb
  Add-Entry $zip 'xl/_rels/workbook.xml.rels' $wbRels
  Add-Entry $zip 'xl/styles.xml' $styles
  Add-Entry $zip 'xl/worksheets/sheet1.xml' $info
  Add-Entry $zip 'xl/worksheets/sheet2.xml' $q
  Add-Entry $zip 'xl/worksheets/sheet3.xml' $g
  $zip.Dispose()
  $fs.Dispose()
  Write-Output ('created: ' + $out)
}
