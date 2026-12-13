# STOLEN HERITAGE — landing page

Static site (EN `index.html`, UA `uk.html`), plain HTML/CSS/JS. Served by unprivileged nginx on port 8080.

- Local preview: `python3 -m http.server 4173`
- Health check: `GET /health`
- Join form: Web3Forms, access key in `data-key` on `#join-form` (public key, safe in HTML)
- Design PDFs: `pdf/`

## Deploy

Follows the thesis-i.com cluster convention (GHCR + ArgoCD + Traefik).

| Item | Value |
|------|-------|
| Namespace | `stolen-heritage` |
| Host | `stolen-heritage.thesis-i.com` (covered by `*.thesis-i.com`) |
| Image | `ghcr.io/nulp-ai-enterprise/stolenheritage` |
| Port | `8080` |

No app secrets. One-time setup on the cluster:

```bash
kubectl create namespace stolen-heritage
kubectl create secret docker-registry ghcr-secret --namespace=stolen-heritage \
  --docker-server=ghcr.io --docker-username=<github-username> --docker-password=<github-pat-read-packages>
kubectl apply -f k8s/argocd-app.yaml
```

Every push to `main` builds the image, pins `sha-XXXXXXX` in `k8s/deployment.yaml`, and ArgoCD syncs it.
