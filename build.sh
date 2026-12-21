#!/bin/bash
set -e

# Desactivar la instalación automática de Pages y hacerla manualmente
echo "=== Instalando dependencias manualmente ==="
pnpm install --no-frozen-lockfile

echo "=== Construyendo el proyecto ==="
pnpm build
 
echo "=== Build completado ==="
