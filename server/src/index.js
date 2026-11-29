import app from './app.js'

const port = Number(process.env.PORT || 4000)
app.listen(port, () => console.log(`shinecoreX API listening on port ${port}`))
