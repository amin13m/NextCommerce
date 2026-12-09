import { runSeed } from "./one-week-seed"

runSeed()
  .then(() => {
    console.log("DONE")
    process.exit(0)
  })
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })