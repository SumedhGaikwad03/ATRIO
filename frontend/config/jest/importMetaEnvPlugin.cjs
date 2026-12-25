// Babel plugin used strictly by Jest to translate Vite's import.meta.env references cleanly in Node tests
module.exports = function importMetaEnvPlugin({ types: t }) {
  return {
    visitor: {
      MetaProperty(path) {
        if (
          path.node.meta.name === "import" &&
          path.node.property.name === "meta"
        ) {
          path.replaceWith(
            t.objectExpression([
              t.objectProperty(
                t.identifier("env"),
                t.memberExpression(t.identifier("process"), t.identifier("env"))
              ),
            ])
          );
        }
      },
    },
  };
};
