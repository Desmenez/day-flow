const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with Dayflow's own key. Android only accepts an update signed
 * with the same key, so losing it means uninstalling the app, and its data.
 *
 * The key is kept outside this public repository, in ../signing by default. Set
 * DAYFLOW_SIGNING to the path of signing.properties to use another place.
 */
const SIGNING_CONFIG = `
        release {
            def propertiesFile = file(System.getenv("DAYFLOW_SIGNING") ?: "\${rootDir}/../../signing/signing.properties")
            if (!propertiesFile.exists()) {
                throw new GradleException("The signing key is missing: \${propertiesFile}. See docs/DEVELOPMENT.md.")
            }
            def signing = new Properties()
            propertiesFile.withInputStream { signing.load(it) }
            storeFile new File(propertiesFile.parentFile, signing["storeFile"])
            storePassword signing["storePassword"]
            keyAlias signing["keyAlias"]
            keyPassword signing["keyPassword"]
        }`;

function replaceOnce(text, pattern, replacement) {
  if (!pattern.test(text)) throw new Error(`build.gradle has no match for ${pattern}`);
  return text.replace(pattern, replacement);
}

module.exports = (config) =>
  withAppBuildGradle(config, (gradle) => {
    let { contents } = gradle.modResults;
    if (!contents.includes('DAYFLOW_SIGNING')) {
      contents = replaceOnce(contents, /signingConfigs \{/, (match) => match + SIGNING_CONFIG);
      contents = replaceOnce(
        contents,
        /(buildTypes \{[\s\S]*?release \{[\s\S]*?signingConfig signingConfigs\.)debug/,
        '$1release',
      );
    }
    gradle.modResults.contents = contents;
    return gradle;
  });
