#include <Arduino.h>
#include <WiFi.h>
#include <Wire.h>
#include <MQTT.h>
#include <ArduinoJson.h>
#include <Adafruit_BME280.h>
#include <time.h>
#if __has_include("smartnest_config.h")
#include "smartnest_config.h"
#else
#include "config.example.h"
#endif

constexpr uint8_t LED_PIN=18;
constexpr char ROOT[]="smartnest/v1/home-a/";
WiFiClient wifi;
MQTTClient bus(1024);
Adafruit_BME280 bme;
bool sensorReady=false,power=false;
String boot;
unsigned long seq=0,lastSample=0,lastConnect=0;
struct Receipt {String id; String ack;};
Receipt recent[16];
int cursor=0;
String pending;

String topic(const char *tail){return String(ROOT)+tail;}
void emitState(){
  JsonDocument msg;
  msg["bootId"]=boot; msg["seq"]=++seq;
  msg["reported"]["power"]=power; msg["reported"]["level"]=0;
  String body;serializeJson(msg,body);
  bus.publish(topic("d0/state"),body,true,1);
}
void measure(const char *tail,const char *metric,float value){
  if(!isfinite(value))return;
  JsonDocument msg;
  msg["bootId"]=boot;msg["seq"]=++seq;
  msg["metric"]=metric;msg["value"]=round(value*10)/10;
  String body;serializeJson(msg,body);
  bus.publish(topic(tail),body,false,0);Serial.println(body);
}
int64_t utcMillis(const char* iso){
  struct tm utc={};
  char *rest=strptime(iso,"%Y-%m-%dT%H:%M:%S",&utc);
  if(!rest)return 0;
  int ms=0;
  if(*rest=='.'){
    ++rest;
    int factor=100;
    while(isdigit(*rest)){ms+=(*rest-'0')*factor;factor/=10;++rest;}
  }
  return strcmp(rest,"Z")==0?int64_t(mktime(&utc))*1000+ms:0;
}
void command(const String &body){
  JsonDocument in;
  if(deserializeJson(in,body))return;
  String cid=in["commandId"]|"";
  if(cid.length()!=36)return;
  for(const auto &r:recent)if(r.id==cid){bus.publish(topic("d0/ack"),r.ack,false,1);return;}
  timeval now;gettimeofday(&now,nullptr);
  int64_t stamp=int64_t(now.tv_sec)*1000+now.tv_usec/1000;
  int64_t expires=utcMillis(in["expiresAt"]|"");
  bool ok=now.tv_sec>1700000000 && stamp<expires && expires-stamp<=6000 &&
    in["schemaVersion"]==1 && in["action"]=="SET_POWER" && in["params"]["power"].is<bool>();
  if(ok){
    power=in["params"]["power"].as<bool>();
    digitalWrite(LED_PIN,power?HIGH:LOW);
    emitState();
  }
  JsonDocument reply;
  reply["schemaVersion"]=1;reply["result"]=ok?"APPLIED":"REJECTED";
  reply["commandId"]=cid;reply["bootId"]=boot;reply["seq"]=++seq;
  reply["reported"]["power"]=power;reply["reported"]["level"]=0;
  String out;serializeJson(reply,out);
  recent[cursor]={cid,out};cursor=(cursor+1)%16;
  bus.publish(topic("d0/ack"),out,false,1);Serial.println(out);
}
void setup(){
  Serial.begin(115200);pinMode(LED_PIN,OUTPUT);digitalWrite(LED_PIN,LOW);
  Wire.begin(21,22);sensorReady=bme.begin(0x76)||bme.begin(0x77);
  if(!sensorReady)Serial.println("BME280 not detected");
  WiFi.mode(WIFI_STA);WiFi.begin(NEST_SSID,NEST_WIFI_PASS);
  configTime(0,0,NEST_NTP);boot=String(esp_random(),HEX)+String(esp_random(),HEX);
  bus.begin(NEST_BROKER,18883,wifi);
  bus.setWill("smartnest/v1/home-a/d0/availability","false",true,1);
  bus.onMessage(+[](String &t,String &p){if(t==topic("d0/cmd"))pending=p;});
}
void loop(){
  if(WiFi.status()!=WL_CONNECTED){delay(100);return;}
  if(!bus.connected()){
    if(millis()-lastConnect<2500)return;
    lastConnect=millis();
    if(!bus.connect("nest-esp32","board",NEST_PASSWORD))return;
    bus.subscribe(topic("d0/cmd"),1);
    bus.publish(topic("d0/availability"),"true",true,1);emitState();
  }
  bus.loop();
  if(pending.length()){String data=pending;pending="";command(data);}
  if(millis()-lastSample>=5000){
    lastSample=millis();
    if(sensorReady){measure("d13/telemetry","temperature",bme.readTemperature());measure("d14/telemetry","humidity",bme.readHumidity());}
  }
  delay(5);
}
