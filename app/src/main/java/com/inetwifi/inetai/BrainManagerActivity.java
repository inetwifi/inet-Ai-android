package com.inetwifi.inetai;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class BrainManagerActivity extends Activity {
    private EditText name, baseUrl, model, apiKey;
    private LinearLayout list;
    private TextView status;
    private String server, token;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF071B2C);
        getWindow().setNavigationBarColor(0xFF071B2C);
        server = getSharedPreferences("MainActivity", MODE_PRIVATE).getString("backend_url", "").replaceAll("/+$", "");
        token = getSharedPreferences("MainActivity", MODE_PRIVATE).getString("backend_token", "");
        LinearLayout root = new LinearLayout(this); root.setOrientation(1); root.setPadding(24,28,24,24); root.setBackgroundColor(0xFF071B2C);
        TextView title = new TextView(this); title.setText("INET AI BRAIN MANAGER"); title.setTextColor(0xFF35D9C5); title.setTextSize(24); root.addView(title);
        TextView note = new TextView(this); note.setText("Magdagdag ng maraming OpenAI-compatible AI providers. Ang API keys ay ise-save nang encrypted sa server."); note.setTextColor(0xFFB8D0DE); note.setTextSize(14); note.setPadding(0,12,0,16); root.addView(note);
        ScrollView scroll = new ScrollView(this); LinearLayout content = new LinearLayout(this); content.setOrientation(1); scroll.addView(content); root.addView(scroll, new LinearLayout.LayoutParams(-1,0,1));
        name = field(content,"Provider name (hal. My AI)");
        baseUrl = field(content,"HTTPS API base URL (hal. https://api.example.com/v1)");
        model = field(content,"Model ID");
        apiKey = field(content,"Private API key"); apiKey.setInputType(0x00000081);
        Button add = button("ADD / UPDATE AI PROVIDER"); content.addView(add); add.setOnClickListener(v -> save());
        Button refresh = button("SYNC CONNECTED PROVIDERS"); content.addView(refresh); refresh.setOnClickListener(v -> load());
        status = new TextView(this); status.setTextColor(0xFFB8D0DE); status.setPadding(0,14,0,14); content.addView(status);
        TextView heading = new TextView(this); heading.setText("CONNECTED AI PROVIDERS"); heading.setTextColor(0xFFFFFFFF); heading.setTextSize(18); content.addView(heading);
        list = new LinearLayout(this); list.setOrientation(1); content.addView(list);
        setContentView(root);
        if (server.isEmpty()) status.setText("I-save muna ang AI Brain Server URL at access token sa main screen.");
        else load();
    }
    private EditText field(LinearLayout parent, String hint) {
        EditText e = new EditText(this); e.setSingleLine(true); e.setHint(hint); e.setTextColor(0xFFFFFFFF); e.setHintTextColor(0xFF7894A5); e.setTextSize(14); parent.addView(e); return e;
    }
    private Button button(String text) { Button b = new Button(this); b.setText(text); return b; }
    private void request(String method, String path, JSONObject body, Callback callback) {
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection)new URL(server + path).openConnection();
                c.setRequestMethod(method); c.setConnectTimeout(10000); c.setReadTimeout(20000);
                c.setRequestProperty("Authorization","Bearer "+token); c.setRequestProperty("Content-Type","application/json");
                if (body != null) { c.setDoOutput(true); try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));} }
                int code=c.getResponseCode(); InputStream in=code>=200&&code<300?c.getInputStream():c.getErrorStream();
                ByteArrayOutputStream bytes=new ByteArrayOutputStream(); byte[] buf=new byte[4096]; int n; while((n=in.read(buf))!=-1)bytes.write(buf,0,n);
                JSONObject result=new JSONObject(bytes.toString("UTF-8"));
                runOnUiThread(() -> callback.done(code,result));
            } catch(Exception e) { runOnUiThread(() -> status.setText("Server error: "+e.getMessage())); }
            finally { if(c!=null)c.disconnect(); }
        }).start();
    }
    private interface Callback { void done(int code, JSONObject result); }
    private void save() {
        if(server.isEmpty() || token.isEmpty()) { status.setText("Kailangan ang server URL at private access token."); return; }
        try {
            JSONObject data=new JSONObject(); data.put("name",name.getText().toString().trim()); data.put("baseUrl",baseUrl.getText().toString().trim()); data.put("model",model.getText().toString().trim()); data.put("apiKey",apiKey.getText().toString().trim());
            status.setText("Sine-save nang secure ang provider...");
            request("POST","/api/admin/providers",data,(code,result)->{
                status.setText(code==201?"Provider added. Nag-sync na ang server.":result.optString("error","Hindi na-save."));
                if(code==201){ apiKey.setText(""); load(); }
            });
        } catch(Exception e){ status.setText(e.getMessage()); }
    }
    private void load() {
        if(server.isEmpty() || token.isEmpty()) { status.setText("I-configure muna ang server URL at access token."); return; }
        request("GET","/api/admin/providers",null,(code,result)->{
            list.removeAllViews();
            if(code!=200){ status.setText(result.optString("error","Hindi ma-sync ang providers.")); return; }
            status.setText("Synced successfully.");
            JSONArray items=result.optJSONArray("providers"); if(items==null)return;
            for(int i=0;i<items.length();i++){
                JSONObject item=items.optJSONObject(i); if(item==null)continue;
                LinearLayout row=new LinearLayout(this); row.setOrientation(0); row.setPadding(0,10,0,10);
                TextView label=new TextView(this); label.setText(item.optString("name")+" • "+item.optString("model")+(item.optBoolean("enabled")?" • ON":" • OFF")); label.setTextColor(0xFFFFFFFF); label.setTextSize(14); row.addView(label,new LinearLayout.LayoutParams(0,-2,1));
                Button remove=button("REMOVE"); row.addView(remove); String id=item.optString("id");
                remove.setOnClickListener(v->request("DELETE","/api/admin/providers/"+id,null,(c2,r2)->{status.setText(c2==200?"Provider removed and synced.":r2.optString("error","Remove failed."));load();}));
                list.addView(row);
            }
            if(items.length()==0) status.setText("Wala pang connected custom providers. Magdagdag sa form sa itaas.");
        });
    }
}
