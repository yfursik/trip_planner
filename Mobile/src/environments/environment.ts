// API base URLs by runtime environment:
// - Browser (ionic serve / npm start): http://localhost:8080/api
// - Android emulator:                  http://10.0.2.2:8080/api
// - Physical phone on the same Wi-Fi:  http://<computer-LAN-IP>:8080/api

export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8080/api',
};
