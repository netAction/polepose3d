param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8080
)

$dockerArgs = @(
    'run'
    '--rm'
    '--name'
    'polepose3d'
    '--publish'
    "127.0.0.1:${Port}:80"
    '--mount'
    "type=bind,source=$PSScriptRoot,target=/usr/share/nginx/html,readonly"
    'nginx:alpine'
)

Write-Host "Pole Pose 3D: http://127.0.0.1:$Port/"
docker @dockerArgs
exit $LASTEXITCODE