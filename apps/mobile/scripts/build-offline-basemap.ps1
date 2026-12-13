Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"
$outDir = "apps/mobile/assets/images/offline-map"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Get-TileX([double]$lon, [int]$z) {
  return [math]::Floor((($lon + 180.0) / 360.0) * [math]::Pow(2, $z))
}
function Get-TileY([double]$lat, [int]$z) {
  $rad = $lat * [math]::PI / 180.0
  $v = (1.0 - [math]::Log([math]::Tan($rad) + 1.0 / [math]::Cos($rad)) / [math]::PI) / 2.0
  return [math]::Floor($v * [math]::Pow(2, $z))
}
function Download-Tile([int]$z, [int]$x, [int]$y) {
  $url = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/$z/$y/$x"
  $wc = New-Object System.Net.WebClient
  $wc.Headers.Add("User-Agent", "Mozilla/5.0")
  return $wc.DownloadData($url)
}

function Build-Mosaic([string]$name, [int]$z, [double]$west, [double]$south, [double]$east, [double]$north, [long]$quality) {
  $x0 = Get-TileX $west $z
  $x1 = Get-TileX $east $z
  $y0 = Get-TileY $north $z
  $y1 = Get-TileY $south $z
  $cols = $x1 - $x0 + 1
  $rows = $y1 - $y0 + 1
  Write-Host "$name z$z tiles x $x0..$x1 ($cols) y $y0..$y1 ($rows) = $($cols*$rows)"

  $bmp = [System.Drawing.Bitmap]::new([int]($cols * 256), [int]($rows * 256))
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  for ($row = 0; $row -lt $rows; $row++) {
    for ($col = 0; $col -lt $cols; $col++) {
      $bytes = Download-Tile $z ($x0 + $col) ($y0 + $row)
      $ms = [System.IO.MemoryStream]::new([byte[]]$bytes)
      $tile = [System.Drawing.Image]::FromStream($ms)
      $g.DrawImage($tile, ($col * 256), ($row * 256), 256, 256)
      $tile.Dispose()
      $ms.Dispose()
      Start-Sleep -Milliseconds 60
    }
  }
  $g.Dispose()

  $path = Join-Path $outDir "$name.jpg"
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
  $params = [System.Drawing.Imaging.EncoderParameters]::new(1)
  $params.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, [long]$quality)
  $bmp.Save($path, $codec, $params)
  $bmp.Dispose()

  $zPow = [math]::Pow(2, $z)
  $minLon = ($x0 / $zPow) * 360.0 - 180.0
  $maxLon = (($x1 + 1) / $zPow) * 360.0 - 180.0
  $maxLat = (0.5 * [math]::Log((1 + [math]::Sin([math]::PI * (1.0 - 2.0 * $y0 / $zPow))) / (1 - [math]::Sin([math]::PI * (1.0 - 2.0 * $y0 / $zPow))))) * 180.0 / [math]::PI
  $minLat = (0.5 * [math]::Log((1 + [math]::Sin([math]::PI * (1.0 - 2.0 * ($y1 + 1) / $zPow))) / (1 - [math]::Sin([math]::PI * (1.0 - 2.0 * ($y1 + 1) / $zPow))))) * 180.0 / [math]::PI
  $size = (Get-Item $path).Length
  Write-Host ("saved {0} {1}x{2}px {3:n0} KB" -f $path, ($cols*256), ($rows*256), ($size/1KB))
  Write-Host ("bounds [[{0}, {1}], [{2}, {3}]]" -f $minLat, $minLon, $maxLat, $maxLon)
}

Build-Mosaic "mati-z12" 12 125.48 6.95 125.78 7.22 68
Build-Mosaic "mati-z13" 13 125.57 7.01 125.68 7.12 72
Build-Mosaic "mati-z14" 14 125.58 7.03 125.66 7.12 72
