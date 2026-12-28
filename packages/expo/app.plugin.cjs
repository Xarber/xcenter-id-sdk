// SPDX-License-Identifier: AGPL-3.0-only
const {withEntitlementsPlist,withInfoPlist,withAndroidManifest,AndroidConfig}=require('expo/config-plugins');
const provider='it.xcenter.id.hints.AccountHintProvider';
module.exports=function withSharedSignIn(config,{appleGroup,androidPackages}={}){
  if(appleGroup!==undefined){
    if(typeof appleGroup!=='string'||!/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(appleGroup))throw new Error('Provide the shared Keychain access group suffix.');
    if(!config.ios?.bundleIdentifier||appleGroup===config.ios.bundleIdentifier)throw new Error('Use a dedicated Keychain group distinct from the private app ID.');
    const group='$(AppIdentifierPrefix)'+appleGroup;
    const privateGroup='$(AppIdentifierPrefix)$(PRODUCT_BUNDLE_IDENTIFIER)';
    config=withEntitlementsPlist(config,c=>{
      const groups=c.modResults['keychain-access-groups']??[];
      if(groups[0]===group)throw new Error('Keep the default Keychain group private. Add the sharing group after it.');
      c.modResults['keychain-access-groups']=[...new Set([...groups,privateGroup,group])];
      return c;
    });
    config=withInfoPlist(config,c=>{c.modResults.XCenterIDHintAccessGroup=group;c.modResults.XCenterIDPrivateAccessGroup=privateGroup;return c;});
  }
  if(androidPackages!==undefined){
    if(!Array.isArray(androidPackages)||androidPackages.length<2||androidPackages.length>30||
       !androidPackages.includes(config.android?.package)||new Set(androidPackages).size!==androidPackages.length||
       !androidPackages.every(id=>typeof id==='string'&&/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(id)))
      throw new Error('List 2–30 distinct Android sibling package IDs, including this app.');
    config=withAndroidManifest(config,c=>{
      const manifest=c.modResults.manifest;
      const app=AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
      manifest.queries??=[];
      if(!manifest.queries.length)manifest.queries.push({});
      const queries=manifest.queries[0].package??=[];
      for(const id of androidPackages)if(id!==config.android.package&&!queries.some(row=>row.$['android:name']===id))
        queries.push({$:{'android:name':id}});
      app.provider=(app.provider??[]).filter(row=>row.$['android:name']!==provider);
      app.provider.push({$:{'android:name':provider,'android:authorities':'${applicationId}.xcenter.account','android:exported':'true','android:grantUriPermissions':'false'}});
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(app,'it.xcenter.id.HINT_PEERS',androidPackages.join(','));
      return c;
    });
  }
  return config;
};
