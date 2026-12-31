import 'package:firebase_core_platform_interface/test.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qurrah/api.dart';
import 'package:qurrah/push.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Firebase's own side, with no app set up beforehand, as on a phone.
class _Firebase extends MockFirebaseApp {
  @override
  Future<List<CoreInitializeResponse>> initializeCore() async => [];
  @override
  Future<CoreInitializeResponse> initializeApp(String appName, CoreFirebaseOptions initializeAppRequest) async =>
      CoreInitializeResponse(name: appName, options: initializeAppRequest, pluginConstants: {});
}

/// The real [FirebasePush], with Firebase's side of the phone and the school's server played by the test.
void main() {
  final binding = TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('plugins.flutter.io/firebase_messaging');
  final log = <String>[];
  var firebaseUp = true;
  var serverUp = true;
  late Api api;
  late FirebasePush push;

  Future<void> tap(String type) => binding.defaultBinaryMessenger.handlePlatformMessage(
      channel.name, channel.codec.encodeMethodCall(MethodCall('Messaging#onMessageOpenedApp', {'data': {'type': type}})), (_) {});
  Future<void> background() async {
    for (final s in [AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused, AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed]) {
      binding.handleAppLifecycleStateChanged(s);
    }
    await pumpEventQueue();
  }

  setUp(() async {
    TestFirebaseCoreHostApi.setUp(_Firebase());
    SharedPreferences.setMockInitialValues({'token': 't'});
    log.clear();
    firebaseUp = serverUp = true;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
      log.add(call.method.replaceFirst('Messaging#', ''));
      if (!firebaseUp && (call.method.endsWith('getToken') || call.method.endsWith('deleteToken'))) throw PlatformException(code: 'unavailable');
      if (call.method.endsWith('getToken')) return {'token': 'phone-1'};
      if (call.method.endsWith('getInitialMessage')) return {'data': {'type': 'attendance.absentCheck'}};
      return null;
    });
    api = Api(await SharedPreferences.getInstance(), MockClient((req) async {
      log.add('${req.method} ${req.url.pathSegments.skip(1).join('/')}');
      return serverUp ? http.Response('{"ok":true}', 200) : throw http.ClientException('offline');
    }));
    push = FirebasePush();
  });
  tearDown(() => push.dispose());

  test('on a weak signal, taps still open what they are about, and the phone is registered on coming back', () async {
    firebaseUp = false;
    final opened = <String>[];
    push.opened.listen((d) => opened.add(d['type'] as String));
    await push.start(api, 'en');
    expect(await push.takeLaunch(), {'type': 'attendance.absentCheck'});
    await tap('message.new');
    await pumpEventQueue();
    expect(opened, ['message.new']);
    expect(log, isNot(contains('POST notifications/devices')));

    firebaseUp = true;
    await background();
    expect(log.where((l) => l == 'POST notifications/devices'), hasLength(1));
    await background(); // registered now: nothing more to do
    expect(log.where((l) => l == 'POST notifications/devices'), hasLength(1));
  });

  test('signing out deletes the phone’s address even when the school’s server can’t be reached', () async {
    await push.start(api, 'en');
    serverUp = false;
    await push.stop(api);
    expect(log, containsAllInOrder(['DELETE notifications/devices/phone-1', 'deleteToken']));
  });

  test('a sign-out without any connection is finished at the next start, once', () async {
    await push.start(api, 'en');
    serverUp = firebaseUp = false;
    await push.stop(api);
    push.dispose();

    firebaseUp = true;
    log.clear();
    push = FirebasePush(); // the app starts again, with nobody signed in
    await push.stop(api);
    expect(log, ['deleteToken']);
    await push.stop(api);
    expect(log, ['deleteToken']);
  });

  test('a phone nobody signed in on asks Firebase for nothing', () async {
    await push.stop(api);
    expect(log, isEmpty);
  });

  test('signing in while the last sign-out is still running registers the phone after it', () async {
    await push.start(api, 'en');
    log.clear();
    final out = push.stop(api);
    await push.start(api, 'ar');
    await out;
    expect(log.indexOf('deleteToken'), lessThan(log.indexOf('POST notifications/devices')));
  });
}
