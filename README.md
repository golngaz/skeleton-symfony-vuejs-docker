# Installation
```bash
docker compose up -d --build
```

* Site : http://localhost:8026 (autre port : `APP_PORT=8080 docker compose up -d --build`)

Les assets sont recompilés à chaque modification (`svd_watcher`). Logs : `docker compose logs -f`.

### Licence

Ce projet utilise **Bulma** — un framework CSS open source sous licence [MIT](https://github.com/jgthms/bulma/blob/master/LICENSE).  
Site officiel : [https://bulma.io/](https://bulma.io/)
