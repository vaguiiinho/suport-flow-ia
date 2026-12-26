#!/usr/bin/env bash
# Deploy na VPS. Uso (na pasta do projeto na VPS): bash deploy.sh <versão> [pasta-da-infra]   ex.: bash deploy.sh 1.0.17
#
# 1. valida a versão, o .env, a infra (rede e nginx) e o compose novo (docker-compose.yml.new, enviado pelo CD);
# 2. baixa as imagens e valida as variáveis do seed. Até aqui, se algo falhar, a versão no ar não muda;
# 3. faz backup do banco (pg_dump), porque as migrations rodam quando a API sobe;
# 4. grava APP_VERSION no .env e sobe com `docker compose up -d --wait`;
# 5. recarrega o nginx, que roda em outro compose, para ele enxergar os IPs dos containers novos.
# Nunca usa `down` nem `-v`: o volume do banco não é tocado.
set -euo pipefail

VERSION="${1:-}"
INFRA_PATH="${2:-/root/projects/infra}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Uso: bash deploy.sh <X.Y.Z> [pasta-da-infra] (recebido: '${VERSION}')" >&2; exit 2; }
cd "$(dirname "$(readlink -f "$0")")"

PROXY_NETWORK="projects-deploy-proxy"
KEEP_BACKUPS=10
# Tem precedência sobre o valor do .env, que só é atualizado na etapa 4.
export APP_VERSION="$VERSION"
log() { printf '\n==> %s\n' "$*"; }
fail() { echo "$*" >&2; exit 1; }
infra() { (cd "$INFRA_PATH" && env -u APP_VERSION docker compose "$@"); }

# --- 1. validações -----------------------------------------------------------------------------------------------
[ -f .env ] || fail ".env não encontrado em $(pwd)"
grep -qE '^POSTGRES_PASSWORD=.+' .env || fail "Falta POSTGRES_PASSWORD no .env (use a senha atual do banco)"

docker network inspect "$PROXY_NETWORK" >/dev/null 2>&1 \
  || fail "Rede ${PROXY_NETWORK} não existe: suba antes o compose de infra (${INFRA_PATH})"
[ -d "$INFRA_PATH" ] || fail "Pasta da infra não encontrada: ${INFRA_PATH}"
infra_services="$(infra config --services)"
nginx_service="$(grep -xm1 nginx <<<"$infra_services" || grep -m1 nginx <<<"$infra_services" || true)"
[ -n "$nginx_service" ] || fail "Nenhum serviço nginx no compose de ${INFRA_PATH}"

compose_file=docker-compose.yml
if [ -f docker-compose.yml.new ]; then compose_file=docker-compose.yml.new; fi
[ -f "$compose_file" ] || fail "docker-compose.yml não encontrado"
log "Validando ${compose_file}"
docker compose -f "$compose_file" config -q

# --- 2. imagens e variáveis --------------------------------------------------------------------------------------
log "Baixando as imagens ${VERSION}"
docker compose -f "$compose_file" pull api worker web

# Validações de formato do seed (as que dependem do banco só rodam na subida): um valor inválido deixaria a API reiniciando sem parar.
log "Validando as variáveis do administrador e do usuário demo"
docker compose -f "$compose_file" run --rm --no-deps -T api node --input-type=module -e '
  try {
    const { readAdminConfig } = await import("./prisma/admin-seed.mjs");
    const { readDemoConfig } = await import("./prisma/demo-seed.mjs");
    readAdminConfig(process.env);
    readDemoConfig(process.env);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
' </dev/null || fail "Variáveis inválidas no .env: corrija e rode o deploy de novo. A versão no ar não foi alterada."

# --- 3. backup do banco ------------------------------------------------------------------------------------------
if [ "$compose_file" = docker-compose.yml.new ]; then
  if [ -f docker-compose.yml ] && ! cmp -s docker-compose.yml docker-compose.yml.new; then
    cp docker-compose.yml docker-compose.yml.bak
    echo "compose anterior salvo em docker-compose.yml.bak"
  fi
  mv docker-compose.yml.new docker-compose.yml
fi

docker compose up -d --wait --wait-timeout 120 postgres
mkdir -p backups
backup="backups/suport-flow-ia-$(date -u +%Y%m%dT%H%M%SZ)-antes-de-${VERSION}.sql.gz"
log "Backup do banco em ${backup}"
# Variáveis expandidas DENTRO do container (aspas simples): a senha não passa pela linha de comando do host.
# O nome final só existe se o dump terminar, para um backup incompleto não parecer válido.
# shellcheck disable=SC2016
(umask 077 && docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' \
  </dev/null | gzip > "${backup}.tmp")
mv "${backup}.tmp" "$backup"
# Mantém só os últimos KEEP_BACKUPS (nomes gerados acima, sem espaços).
# shellcheck disable=SC2012
ls -1t backups/suport-flow-ia-*.sql.gz | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm --

# --- 4. sobe a versão nova ---------------------------------------------------------------------------------------
previous_version="$(sed -n 's/^APP_VERSION=//p' .env | tail -n 1)"
if grep -q '^APP_VERSION=' .env; then
  sed -i "s/^APP_VERSION=.*/APP_VERSION=${VERSION}/" .env
else
  printf '\nAPP_VERSION=%s\n' "$VERSION" >> .env
fi

log "Subindo ${VERSION}"
if ! docker compose up -d --wait --wait-timeout 300; then
  echo "Deploy falhou: containers não ficaram saudáveis." >&2
  docker compose ps -a >&2 || true
  docker compose logs --tail 80 api worker web >&2 || true
  echo "Versão anterior: ${previous_version:-desconhecida}. Para voltar: bash deploy.sh <versão anterior>" >&2
  echo "As migrations já aplicadas não são desfeitas; o backup está em ${backup}" >&2
  exit 1
fi
docker compose ps

# --- 5. nginx da infra -------------------------------------------------------------------------------------------
# reload, e não restart: o nginx atende outros projetos da VPS. Se a config falhar, ele continua com a atual.
log "Recarregando o nginx (${INFRA_PATH})"
infra exec -T "$nginx_service" sh -c 'nginx -t && nginx -s reload' </dev/null \
  || fail "A versão ${VERSION} subiu, mas o nginx não recarregou: o site pode responder 502"

# Remove só imagens antigas DESTE projeto (outros projetos da VPS não são tocados); imagens em uso não são removidas.
docker images --format '{{.Repository}}:{{.Tag}}' \
  | grep -E '^vaguiiinho/suport-flow-ia-(api|web|worker):' \
  | grep -vE ":(${VERSION//./\\.}|latest)$" \
  | xargs -r docker rmi >/dev/null 2>&1 || true
log "Deploy ${VERSION} concluído"
