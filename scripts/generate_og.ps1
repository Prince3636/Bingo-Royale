[void][System.Reflection.Assembly]::LoadWithPartialName('System.Drawing')

$iconPath = "d:\Projects\bingo-royale\public\app-icon-source.png"
$outPath = "d:\Projects\bingo-royale\public\og-image.png"

if (!(Test-Path $iconPath)) {
    Write-Error "Source icon not found at $iconPath"
    exit 1
}

$width = 1200
$height = 630

$bmp = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

# Background linear gradient (#090d16 -> #160432)
$rect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
$c1 = [System.Drawing.ColorTranslator]::FromHtml("#090d16")
$c2 = [System.Drawing.ColorTranslator]::FromHtml("#160432")
$bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $c1, $c2, 35)
$g.FillRectangle($bgBrush, $rect)

# Subtle ambient circles
$amberGlow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 245, 158, 11))
$purpleGlow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(35, 168, 85, 247))
$g.FillEllipse($amberGlow, -100, -100, 500, 500)
$g.FillEllipse($purpleGlow, 800, 200, 520, 520)

# Draw border accent card
$borderPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#f59e0b"), 6)
$g.DrawRectangle($borderPen, 24, 24, $width - 48, $height - 48)

# Load and draw rounded icon on left
$src = [System.Drawing.Image]::FromFile($iconPath)
$iconSize = 310
$iconX = 95
$iconY = [int](($height - $iconSize) / 2)

$radius = 48
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc($iconX, $iconY, $radius, $radius, 180, 90)
$path.AddArc($iconX + $iconSize - $radius, $iconY, $radius, $radius, 270, 90)
$path.AddArc($iconX + $iconSize - $radius, $iconY + $iconSize - $radius, $radius, $radius, 0, 90)
$path.AddArc($iconX, $iconY + $iconSize - $radius, $radius, $radius, 90, 90)
$path.CloseFigure()

$g.SetClip($path)
$g.DrawImage($src, $iconX, $iconY, $iconSize, $iconSize)
$g.ResetClip()

$iconBorderPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#f59e0b"), 5)
$g.DrawPath($iconBorderPen, $path)

# Typography on right
$textX = 460
$amberBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#fbbf24"))
$whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#cbd5e1"))

$tagFont = New-Object System.Drawing.Font("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)
$titleFont = New-Object System.Drawing.Font("Segoe UI", 58, [System.Drawing.FontStyle]::Bold)
$subFont = New-Object System.Drawing.Font("Segoe UI", 22, [System.Drawing.FontStyle]::Regular)
$pillFont = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)

$g.DrawString("MULTIPLAYER ARCADE BOARD GAME", $tagFont, $amberBrush, $textX, 155)
$g.DrawString("BINGO ROYALE", $titleFont, $whiteBrush, $textX - 4, 195)
$g.DrawString("Play 5x5 Bingo Online with Friends, Smart AI Bots,", $subFont, $mutedBrush, $textX, 305)
$g.DrawString("or Offline over Local Wi-Fi Hotspot.", $subFont, $mutedBrush, $textX, 345)

# Draw 3 Feature Pills
$pills = @("Online 1-5 Players", "Offline Wi-Fi / Hotspot", "Free • No Download")
$px = $textX
$py = 425
$pillBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(40, 245, 158, 11))
$pillPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#f59e0b"), 2)

foreach ($pText in $pills) {
    $sz = $g.MeasureString($pText, $pillFont)
    $pw = [int]$sz.Width + 28
    $ph = 40
    $g.FillRectangle($pillBg, $px, $py, $pw, $ph)
    $g.DrawRectangle($pillPen, $px, $py, $pw, $ph)
    $g.DrawString($pText, $pillFont, $amberBrush, $px + 14, $py + 9)
    $px += $pw + 14
}

$bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

# Cleanup
$src.Dispose()
$path.Dispose()
$bgBrush.Dispose()
$amberGlow.Dispose()
$purpleGlow.Dispose()
$borderPen.Dispose()
$iconBorderPen.Dispose()
$amberBrush.Dispose()
$whiteBrush.Dispose()
$mutedBrush.Dispose()
$pillBg.Dispose()
$pillPen.Dispose()
$tagFont.Dispose()
$titleFont.Dispose()
$subFont.Dispose()
$pillFont.Dispose()
$g.Dispose()
$bmp.Dispose()

Write-Host "Generated OG Image at $outPath ($width x $height)"
