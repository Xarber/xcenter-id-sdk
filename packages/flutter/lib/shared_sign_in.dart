// SPDX-License-Identifier: AGPL-3.0-only
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:xcenter_id_server/xcenter_id_server.dart' show getSignInGroup, issuer;

/// Short-lived issuer selection. Never persist this value as a product session.
class XCenterAccountSelection {
  final String username;
  final String group;
  final String choice;
  final bool linked;
  final String? receipt;
  const XCenterAccountSelection._(this.username,this.group,this.choice,this.linked,this.receipt);
  static const switchAccount=XCenterAccountSelection._('','','switch',false,null);
  static const _channel=MethodChannel('it.xcenter.id/hints');
  static final _proof=RegExp(r'^[a-zA-Z0-9_-]{43}$');

  static Future<bool> configured() async {
    if(kIsWeb) return false;
    try { return await _channel.invokeMethod<bool>('configured') == true; }
    catch (_) { return false; }
  }

  static Future<XCenterAccountSelection?> suggestion(String clientId) async {
    if(!await configured()) return null;
    final client=http.Client();
    try {
      final reference=await _channel.invokeMethod<String>('read');
      if(reference==null || !RegExp(r'^[a-f0-9]{64}$').hasMatch(reference)) return null;
      final request=http.Request('POST',Uri.parse('$issuer/account/sign-in-preview'))
        ..followRedirects=false
        ..headers['Content-Type']='application/json'
        ..body=jsonEncode({'client_id':clientId,'reference':reference});
      final response=await client.send(request).then(http.Response.fromStream).timeout(const Duration(seconds:4));
      if(response.statusCode!=200)return null;
      final data=jsonDecode(utf8.decode(response.bodyBytes)) as Map<String,dynamic>;
      final group=getSignInGroup({'xcenter_sign_in_group':data['group']});
      final name=data['username'],choice=data['choice'],linked=data['linked'],receipt=data['receipt'];
      if(group==null || name is! String || !RegExp(r'^[a-zA-Z0-9._-]{1,100}$').hasMatch(name) ||
          choice is! String || !_proof.hasMatch(choice) || linked is! bool ||
          linked && (receipt is! String || !_proof.hasMatch(receipt))) return null;
      return XCenterAccountSelection._(name,group,choice,linked,linked?receipt as String:null);
    } catch (_) { return null; }
    finally {client.close();}
  }

  static Future<String?> privateBinding(String clientId) =>
      _channel.invokeMethod<String>('readBinding',{'client':clientId});

  static Future<void> remember(String clientId, Map<String,dynamic> tokens) async {
    final reference=tokens['xcenter_account_hint'],binding=tokens['xcenter_device_binding'];
    if(reference is! String || binding is! String) return;
    try {
      await _channel.invokeMethod<bool>('remember',{'client':clientId,'reference':reference,'binding':binding});
    } catch (_) { /* Optional sharing never invalidates successful sign-in. */ }
  }

  static Future<void> clear(String clientId) async {
    if (await configured()) await _channel.invokeMethod<void>('clear',{'client':clientId});
  }
}
