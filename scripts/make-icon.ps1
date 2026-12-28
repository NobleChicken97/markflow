# Generates build/icon.png (512px) and build/icon.ico (multi-size PNG-in-ICO).
# Run from the repository root: powershell -ExecutionPolicy Bypass -File scripts/make-icon.ps1
Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$outDir = Join-Path (Get-Location) 'build'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-IconBitmap([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = [float]$size / 512.0
    $g.ScaleTransform($s, $s)

    # Rounded tile with warm ochre gradient
    $tile = New-RoundedRectPath 20 20 472 472 112
    $rect = New-Object System.Drawing.RectangleF(20, 20, 472, 472)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.ColorTranslator]::FromHtml('#E3A062'), [System.Drawing.ColorTranslator]::FromHtml('#B2602C'), 55)
    $g.FillPath($brush, $tile)
    $brush.Dispose()

    # Subtle inner highlight ring
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(70, 255, 244, 228), 6)
    $g.DrawPath($ringPen, (New-RoundedRectPath 34 34 444 444 98))
    $ringPen.Dispose()

    # Soft drop shadow under the page
    $shadow = New-RoundedRectPath 154 128 232 282 22
    $shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(55, 40, 18, 4))
    $g.FillPath($shadowBrush, $shadow)
    $shadowBrush.Dispose()

    # Cream page with folded corner
    $page = New-Object System.Drawing.Drawing2D.GraphicsPath
    $page.AddArc(138, 106, 36, 36, 180, 90)
    $page.AddLine(156, 106, 318, 106)
    $page.AddLine(318, 106, 374, 162)
    $page.AddLine(374, 162, 374, 372)
    $page.AddArc(338, 354, 36, 36, 0, 90)
    $page.AddLine(356, 390, 174, 390)
    $page.AddArc(138, 354, 36, 36, 90, 90)
    $page.CloseFigure()
    $pageBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#FAF4EA'))
    $g.FillPath($pageBrush, $page)
    $pageBrush.Dispose()

    # Folded corner
    $fold = New-Object System.Drawing.Drawing2D.GraphicsPath
    $fold.AddPolygon(@(
        (New-Object System.Drawing.PointF(318, 106)),
        (New-Object System.Drawing.PointF(374, 162)),
        (New-Object System.Drawing.PointF(334, 162)),
        (New-Object System.Drawing.PointF(318, 146))
    ))
    $foldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#DDCDB8'))
    $g.FillPath($foldBrush, $fold)
    $foldBrush.Dispose()

    # Letter M
    $ink = [System.Drawing.ColorTranslator]::FromHtml('#1C130C')
    $mFont = New-Object System.Drawing.Font('Segoe UI', 150, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $mBrush = New-Object System.Drawing.SolidBrush($ink)
    $g.DrawString('M', $mFont, $mBrush, (New-Object System.Drawing.PointF(256, 222)), $sf)
    $mBrush.Dispose()
    $mFont.Dispose()

    # Markdown flourish lines
    $linePen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#B2602C'), 16)
    $linePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $linePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($linePen, 186, 318, 326, 318)
    $g.DrawLine($linePen, 186, 348, 282, 348)
    $linePen.Dispose()

    $g.Dispose()
    return $bmp
}

# Master PNG
$master = New-IconBitmap 512
$master.Save((Join-Path $outDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# Multi-size ICO with PNG-compressed entries
$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngBytes = New-Object System.Collections.Generic.List[byte[]]
foreach ($size in $sizes) {
    $bmp = New-IconBitmap $size
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBytes.Add($ms.ToArray())
    $ms.Dispose()
    $bmp.Dispose()
}
$master.Dispose()

$icoPath = Join-Path $outDir 'icon.ico'
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$sizes.Count)
$offset = 6 + (16 * $sizes.Count)
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $dim = $sizes[$i]
    $dimByte = if ($dim -ge 256) { 0 } else { $dim }
    $bw.Write([byte]$dimByte)
    $bw.Write([byte]$dimByte)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$pngBytes[$i].Length)
    $bw.Write([uint32]$offset)
    $offset += $pngBytes[$i].Length
}
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $bw.Write($pngBytes[$i])
}
$bw.Flush()
$bw.Close()
$fs.Close()

Write-Output ("Created {0} and {1}" -f (Join-Path $outDir 'icon.png'), $icoPath)
