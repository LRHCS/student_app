export default {
  name: "Learnindoo",
  type: "javascript",
  build: {
    command: "npm run build",
    cwd: process.cwd(),
    watch_dir: "app",
  },
  workers_dev: true,
} 