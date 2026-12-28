library;

import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/widgets.dart' as widgets show AppLifecycleState, WidgetsBinding, WidgetsBindingObserver;
import 'shared_sign_in.dart';
import 'package:url_launcher/url_launcher.dart';
import 'data_client.dart';

export 'browser_sign_in.dart';
export 'data_client.dart';
export 'oauth.dart';
export 'shared_sign_in.dart';
export "package:xcenter_id_server/xcenter_id_server.dart" show XCenterSessionTokens, XCenterSessionTokenSource, getSignInGroup;


class OverviewProfile {
  final String name;
  final String username;
  final Uri? picture;
  final ImageProvider? avatar;
  final String? email;
  final bool verified;
  final bool administrator;

  const OverviewProfile({
    required this.name, required this.username, this.picture, this.avatar, this.email,
    this.verified = false, this.administrator = false,
  });
}

class AccountOverview extends StatefulWidget {
  final OverviewProfile? profile;
  final String clientId;
  final Future<void> Function() signIn;
  final Future<void> Function(XCenterAccountSelection)? selectAccount;
  final Future<void> Function() signOut;
  final Widget? settings;
  final XCenterConnectionStatus connectionStatus;

  const AccountOverview({
    super.key, required this.profile, required this.clientId,
    required this.signIn, required this.signOut, this.settings, this.selectAccount,
    this.connectionStatus = XCenterConnectionStatus.active,
  });

  @override
  State<AccountOverview> createState() => _AccountOverviewState();
}

class _AccountOverviewState extends State<AccountOverview> with widgets.WidgetsBindingObserver {
  XCenterAccountSelection? _suggestion;
  bool _review=false;
  int _revision=0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    widgets.WidgetsBinding.instance.addObserver(this);
    _load();
  }
  @override
  void didUpdateWidget(AccountOverview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if(widget.clientId!=oldWidget.clientId || (widget.profile==null)!=(oldWidget.profile==null) ||
        (widget.selectAccount==null)!=(oldWidget.selectAccount==null)) {
      _suggestion=null;
      _review=false;
      _error=null;
      _load();
    }
  }
  @override
  void didChangeAppLifecycleState(widgets.AppLifecycleState state) {
    if(state==widgets.AppLifecycleState.resumed){_load();}
    else {
      ++_revision;
      _timer?.cancel();
      if(mounted && _suggestion!=null)setState(()=>_suggestion=null);
    }
  }
  @override
  void dispose(){
    ++_revision;
    _timer?.cancel();
    widgets.WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _load() async {
    final revision=++_revision;
    _timer?.cancel();
    if(widget.profile!=null || widget.selectAccount==null || _review)return;
    final item=await XCenterAccountSelection.suggestion(widget.clientId);
    if(!mounted || revision!=_revision || _review)return;
    setState(()=>_suggestion=item);
    if(item!=null)_timer=Timer(const Duration(seconds:90),_load);
  }

  bool _busy = false;
  String? _error;

  Future<void> _signIn([XCenterAccountSelection? selection]) async {
    setState(() { _busy = true; _error = null; });
    try {
      if(selection==null){await widget.signIn();}
      else {await widget.selectAccount!(selection);}
    } catch (_) {
      if (mounted) setState(() {
        _review=selection?.linked==true;
        _error=_review?'Confirm access to continue.':'Could not sign in with X-Center ID.';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = widget.profile;
    final colors = Theme.of(context).colorScheme;
    final blocked = widget.connectionStatus == XCenterConnectionStatus.emailReauthorizationRequired;
    return Card(
      color: colors.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('X-Center ID', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 10),
            if (profile == null) ...[
              if (_suggestion case final item? when !_review) ...[
                Row(children:[
                  CircleAvatar(child:Text(item.username[0].toUpperCase())),
                  const SizedBox(width:12),
                  Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
                    Text('Are you @${item.username}?',style:Theme.of(context).textTheme.titleMedium),
                    Text('${item.group} · Shared sign-in'),
                  ])),
                ]),
                const SizedBox(height:12),
                Wrap(spacing:8,runSpacing:8,children:[
                  FilledButton(onPressed:_busy?null:()=>_signIn(item),child:Text(item.linked?'Use this account':'Link app')),
                  OutlinedButton(onPressed:_busy?null:()=>_signIn(XCenterAccountSelection.switchAccount),child:const Text('Switch account')),
                ]),
              ] else ...[
                Text(_review?'Confirm access with X-Center ID':'Sign in or create an account'),
                FilledButton(onPressed:_busy?null:()=>_signIn(),child:Text(_review?'Review access':'Continue with X-Center ID')),
              ],
            ] else ...[
              _Identity(profile, showPhoto: !blocked),
              if (blocked) Card.outlined(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Email required to continue', style: Theme.of(context).textTheme.titleSmall),
                      const Text('Reauthorize X-Center ID to share an email address this app accepts.'),
                      OutlinedButton(onPressed: _busy ? null : _signIn, child: const Text('Reauthorize')),
                    ],
                  ),
                ),
              ),
              OutlinedButton(
                onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                  builder: (_) => _Details(
                    profile: profile, clientId: widget.clientId,
                    signOut: widget.signOut, settings: widget.settings, showPhoto: !blocked,
                  ),
                )),
                child: const Text('Manage account & data →'),
              ),
            ],
            if (_error case final message?)
              Semantics(liveRegion: true, child: Text(message, style: TextStyle(color: colors.error))),
          ],
        ),
      ),
    );
  }
}

class _Identity extends StatelessWidget {
  final OverviewProfile profile;
  final bool showPhoto;
  const _Identity(this.profile, {this.showPhoto = true});

  @override
  Widget build(BuildContext context) {
    final picture = profile.picture;
    final avatar = showPhoto ? (profile.avatar ?? (picture != null && picture.scheme == 'https' && picture.userInfo.isEmpty
      ? NetworkImage(picture.toString()) : null)) : null;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          foregroundImage: avatar,
          onForegroundImageError: avatar == null ? null : (_, _) {},
          child: const Icon(Icons.person_outline, semanticLabel: null),
        ),
        const SizedBox(width: 12),
        Expanded(child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(profile.name, style: Theme.of(context).textTheme.titleMedium),
            Text('@${profile.username}'),
            if (profile.email case final email?) Text(email),
            if (profile.verified) const Text('✓ Verified profile'),
            if (profile.administrator) const Text('◆ Administrator'),
          ],
        )),
      ],
    );
  }
}

class _Details extends StatefulWidget {
  final OverviewProfile profile;
  final String clientId;
  final Future<void> Function() signOut;
  final Widget? settings;
  final bool showPhoto;

  const _Details({
    required this.profile, required this.clientId, required this.signOut, this.settings, required this.showPhoto,
  });

  @override
  State<_Details> createState() => _DetailsState();
}

class _DetailsState extends State<_Details> {
  bool _busy = false;
  String? _error;

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() { _busy = true; _error = null; });
    try {
      await action();
    } catch (_) {
      if (mounted) setState(() => _error = 'X-Center ID could not complete this action.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _open(Uri url) async {
    if (!await launchUrl(url, mode: LaunchMode.externalApplication)) {
      throw StateError('Could not open dashboard.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Manage account & data')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          _Identity(widget.profile, showPhoto: widget.showPhoto),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            OutlinedButton(
              onPressed: _busy ? null : () => _run(() => _open(Uri.https('id.xcenter.it', '/dashboard'))),
              child: const Text('Open dashboard'),
            ),
            if (widget.clientId.isNotEmpty) OutlinedButton(
              onPressed: _busy ? null : () => _run(() => _open(Uri(
                scheme: 'https', host: 'id.xcenter.it', pathSegments: ['permissions', widget.clientId],
              ))),
              child: const Text('Manage app'),
            ),
            TextButton(
              onPressed: _busy ? null : () => _run(() async {
                await widget.signOut();
                if (mounted) Navigator.of(context).pop();
              }),
              child: Text('Sign out', style: TextStyle(color: colors.error)),
            ),
          ]),
          if (_error case final message?)
            Semantics(liveRegion: true, child: Text(message, style: TextStyle(color: colors.error))),
          if (widget.settings case final settings?) ...[const Divider(), settings],
        ],
      ),
    );
  }
}
