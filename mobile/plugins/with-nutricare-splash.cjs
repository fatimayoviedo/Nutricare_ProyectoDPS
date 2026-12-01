const { copyFile, mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { withAndroidStyles, withDangerousMod } = require('expo/config-plugins');

module.exports = function withNutriCareSplash(config) {
  config = withDangerousMod(config, ['android', async (config) => {
    const drawable = join(config.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
    await mkdir(drawable, { recursive: true });
    await copyFile(join(__dirname, 'nutricare-splash.xml'), join(drawable, 'nutricare_splash.xml'));
    return config;
  }]);
  return withAndroidStyles(config, (config) => {
    const splashTheme = config.modResults.resources.style?.find((style) => style.$.name === 'Theme.App.SplashScreen');
    const icon = splashTheme?.item?.find((item) => item.$.name === 'windowSplashScreenAnimatedIcon');
    if (icon) icon._ = '@drawable/nutricare_splash';
    return config;
  });
};
