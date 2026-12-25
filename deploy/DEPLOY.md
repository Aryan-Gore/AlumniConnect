# Deploying AlumniConnect for free (Oracle Cloud Always Free VM)

One free virtual server runs everything with Docker Compose: MySQL, the Spring Boot
backend, the Python analytics service, the React frontend, and Caddy, which serves the
site over HTTPS. Free plans change, so check Oracle's current "Always Free" limits first.

## 1. Create the server

1. Sign up at https://www.oracle.com/cloud/free/. A card is needed for identity checks;
   Always Free resources are not charged.
2. Console -> Compute -> Instances -> Create instance.
   - Image: Canonical Ubuntu 22.04 (or 24.04).
   - Shape: Ampere (VM.Standard.A1.Flex), 2 OCPUs and 12 GB memory is plenty.
     If it says "Out of capacity", try again later or pick another availability domain.
   - Networking: keep "Assign a public IPv4 address" ticked.
   - SSH keys: let Oracle generate a pair and download the private key (`.key` file).
3. Copy the instance's public IP address once it is Running.

## 2. Open ports 80 and 443

Oracle blocks them twice, so do both.

1. Cloud firewall: Instance -> Subnet -> Security List -> Add Ingress Rules.
   Source CIDR `0.0.0.0/0`, TCP, destination ports `80` and then a second rule for `443`.
2. Server firewall (after you SSH in, step 3):
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo apt-get install -y iptables-persistent   # answer Yes to save current rules
   sudo netfilter-persistent save
   ```
Do not open 3306 (MySQL) or 8080.

## 3. Log in and install Docker

From Windows PowerShell (use your key path and the server IP):
```powershell
ssh -i C:\path\to\ssh-key.key ubuntu@YOUR_SERVER_IP
```
On the server:
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
exit
```
SSH in again so the docker group applies. Add swap as a safety net for the Java build:
```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 4. Get a free address with HTTPS

Pick one:
- **sslip.io (no signup):** your address is the IP with dashes. For IP `129.146.10.20`
  use `129-146-10-20.sslip.io`.
- **DuckDNS:** create a free name at https://www.duckdns.org (e.g. `svvv-alumni.duckdns.org`),
  point it at the server IP.

Caddy fetches the certificate by itself on first start; the name must already point at the server.

## 5. Get the code and configure

```bash
git clone https://github.com/Aryan-Gore/AlumniConnect.git
cd AlumniConnect
cp deploy/.env.example deploy/.env
nano deploy/.env
```
Fill in:
- `DOMAIN` - the address from step 4, without `https://`.
- `MYSQL_ROOT_PASSWORD` - run `openssl rand -base64 48`, paste the result.
- `JWT_SECRET` - run `openssl rand -base64 64`, paste the result.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` - your first admin login.

Save with Ctrl+O, Enter, then Ctrl+X.

The sample students and alumni in `demo_data.sql` load by default, which suits a demo.
For a clean installation delete the `demo_data.sql` line in `deploy/docker-compose.prod.yml`
before the first start (the database only reads these files the first time it is created).

## 6. Start it

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
```
The first build takes roughly 5 to 15 minutes. Watch progress with:
```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env ps
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env logs -f backend
```
Open `https://YOUR_DOMAIN` and sign in. Then import `sample-data/alumni_import_sample.csv`
from the admin CSV import page if you want records to claim.

## 7. Update after you push new code

```bash
cd ~/AlumniConnect && git pull
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
```
Data and uploaded photos live in Docker volumes, so they survive updates.

## 8. Back up the database

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec -T mysql \
  sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" alumniconnect' > backup-$(date +%F).sql
```
Copy the file to your own computer with `scp`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Browser cannot connect | Check both firewalls (step 2) and that `DOMAIN` points at the server IP. |
| Certificate error | The name did not resolve when Caddy started. Fix DNS, then `docker compose ... restart caddy`. |
| Login or API calls fail | Confirm `DOMAIN` has no `https://` or trailing slash, then rebuild the frontend (`up -d --build`). |
| Backend keeps restarting | `logs backend`. A schema `validate` error means the database was created from an older schema. |
| Chat does not update live | Confirm you are on `https://` and the `/api/*` rule in `deploy/Caddyfile` is unchanged. |
| Out of memory during build | Make sure the swap file from step 3 is active (`free -h`). |
| Server is stopped by Oracle | Free instances that stay idle for a long time can be reclaimed. Log in and use it regularly. |
