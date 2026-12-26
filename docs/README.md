# TyForge - Documentação Técnica

Site de documentação do TyForge da Navegar Sistemas, construído com [Docusaurus](https://docusaurus.io/).

## Início Rápido

### Pré-requisitos

- Node.js v24.0.0+
- npm (instalado com o Node.js)

### Instalação e Execução

```bash
# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento (porta 4200)
npm run dev

# Build para produção
npm run build

# Servir build localmente
npm run serve
```

O site estará disponível em: http://localhost:4200

## Docker

### Produção

```bash
docker compose -f docker-compose.yml up
```

### Desenvolvimento

```bash
# Copiar o arquivo de exemplo
cp docker-compose.override.example.yml docker-compose.override.yml

# Subir com hot reload
docker compose up
```

O override de desenvolvimento:
- Usa `Dockerfile.dev` com `docusaurus start --poll` (hot reload)
- Monta a pasta do projeto inteira em `/app` para refletir alterações em tempo real. A `node_modules` usada é a local: rode `npm install` antes
- Desabilita `read_only` e `healthcheck`
- Aumenta limites de CPU/memória para suportar o webpack em modo dev

## Comandos

```bash
npm run dev          # Servidor de desenvolvimento
npm run build        # Build para produção
npm run serve        # Serve build local
npm run clear        # Limpa cache
npm run typecheck    # Verificação de tipos
```

---

**Navegar Sistemas** - TyForge Docs v1.0.0
