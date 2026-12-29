# 3D-Regie bauen

`studio3d.js` im Hauptordner ist die fertige, verkleinerte Datei. Die Quelle liegt hier.
Nach einer Änderung in einem leeren Ordner außerhalb des Repos bauen:

    npm install three@0.170.0 esbuild
    NODE_PATH=node_modules npx esbuild <Repo>/quellen/studio3d.js --bundle --minify --format=esm --legal-comments=eof --outfile=<Repo>/studio3d.js

three.js steht unter der MIT-Lizenz.
