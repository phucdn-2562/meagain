module.exports = {
  apps: [
    {
      name: 'dev-meagain',
      script: 'dist/main.js',

      instances: 1,
      exec_mode: 'cluster',
      watch: false,
      autorestart: true,

      max_memory_restart: '1G',
      exp_backoff_restart_delay: 100,

      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      combine_logs: true,
      merge_logs: true,

      wait_ready: true,
      listen_timeout: 10000,
      kill_timeout: 5000,
    },
  ],
};
